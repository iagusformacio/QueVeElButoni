/**
 * R23.4 · LA PEROLA I EL POU AMB MATERIAL RIC (CAIXA, 30/10/2026)
 * ----------------------------------------------------------------
 * Ordre de CLAUDE (R23, punt 4): «La Perola i el Pou amb material ric (coure
 * envellit, aigua amb reflex), no de plàstic».
 *
 * Què és «no de plàstic»: un material pla i brillant per igual a tota la
 * superfície. Un material ric té **història**: el coure està martellejat, té
 * verdet a les juntes, fum al cul i llums als colps; l'almívar de la Perola té
 * vetes i escuma; el vòrtex del Pou té un reflex que no és una taca blanca.
 *
 * Ací no hi ha models: hi ha **materials** (color, rugositat i un descriptor
 * PBR llest per a enganxar), perquè la geometria de la Perola i del Pou és del
 * motor i funciona. Servei: `art.metalls_2026`.
 *
 * **R23.4c (23.4.2) · desgranat.** Al joc la Perola i el Pou no són materials separats: són
 * **una sola malla fusionada** amb colors per vèrtex (`prepararPeca`). Pintar-la sencera
 * tornava el pedestal gòtic de coure i el pou sencer d'aigua. Ara `aplicarMetalls` **partix
 * la malla per color** (coure `#b8733a`, aigua maragda `#3fd08a`) i visten només eixes
 * cares: el perol té coure martellejat i el pou té vòrtex, i la pedra es queda pedra.
 */

/* ─────────────────────────── utilitats ─────────────────────────── */

function rng(llavor) {
  let s = (llavor || 1) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function llenç(ample, alt = ample) {
  const doc = typeof document !== 'undefined' ? document : null;
  if (!doc?.createElement) return null;
  const c = doc.createElement('canvas');
  c.width = ample; c.height = alt;
  return c;
}

function hex2rgb(h) {
  const s = h.replace('#', '');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}
function css([r, g, b], a = 1) {
  return a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`;
}
function barreja(a, b, t) {
  const A = hex2rgb(a); const B = hex2rgb(b);
  return css([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}

/** Soroll de valor suau, per a les taques de verdet i les vetes de l'almívar. */
function soroll(ample, alt, celles, r) {
  const n = celles + 1;
  const g = new Float32Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(ample * alt);
  for (let y = 0; y < alt; y++) {
    const fy = (y / alt) * celles; const y0 = Math.floor(fy); const ty = fy - y0;
    const sy = ty * ty * (3 - 2 * ty);
    for (let x = 0; x < ample; x++) {
      const fx = (x / ample) * celles; const x0 = Math.floor(fx); const tx = fx - x0;
      const sx = tx * tx * (3 - 2 * tx);
      const a = g[y0 * n + x0]; const b = g[y0 * n + x0 + 1];
      const c = g[(y0 + 1) * n + x0]; const d = g[(y0 + 1) * n + x0 + 1];
      out[y * ample + x] = (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
    }
  }
  return out;
}

/* ─────────────────────────── el coure ─────────────────────────── */

/** Els tons del coure: el de la Perola és coure vell, no or i no coure de cuina. */
export const COURE = Object.freeze({
  base: '#a2603a', clar: '#cf8a52', fosc: '#5e3320',
  verdet: '#5f8f72', fum: '#241a16', lluent: '#f0c089',
});

/**
 * Coure martellejat i envellit, 1024².
 *  · els colps del martell: casquets rodons amb la vora clara i el fons fosc;
 *  · el verdet, només a les juntes i a les zones que toca l'aire humit;
 *  · el fum del cul, que és on toca les brases;
 *  · i una lluentor de desgast on la Iaia pega la cullera.
 *
 * @param {object} [opcions] `{ mida = 1024, llavor = 1 }`
 * @returns {HTMLCanvasElement|null}
 */
export function crearCoure({ mida = 1024, llavor = 1 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + 1201);

  // 1 · la planxa: dues octaves de soroll perquè el coure no siga d'un sol to
  const gran = soroll(mida, mida, 22, r);
  const fi = soroll(mida, mida, 90, r);
  const im = ctx.createImageData(mida, mida);
  const d = im.data;
  const [br, bg, bb] = hex2rgb(COURE.base);
  const [cr, cg, cb] = hex2rgb(COURE.clar);
  const [fr, fg, fb] = hex2rgb(COURE.fosc);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const t = (gran[p] * 0.7 + fi[p] * 0.3 - 0.5) * 1.15;
    const cl = t > 0 ? t * 2 : 0; const fo = t < 0 ? -t * 2 : 0;
    d[i] = br + (cr - br) * cl + (fr - br) * fo;
    d[i + 1] = bg + (cg - bg) * cl + (fg - bg) * fo;
    d[i + 2] = bb + (cb - bb) * cl + (fb - bb) * fo;
    d[i + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);

  // 2 · els colps del martell: casquets de 24 a 56 px, mai en graella
  const colps = 160;
  for (let k = 0; k < colps; k++) {
    const x = r() * mida; const y = r() * mida;
    const rr = mida * (0.012 + r() * 0.028);
    const g = ctx.createRadialGradient(x - rr * 0.3, y - rr * 0.3, rr * 0.1, x, y, rr);
    g.addColorStop(0, 'rgba(255,214,166,0.20)');
    g.addColorStop(0.55, 'rgba(255,190,130,0.05)');
    g.addColorStop(1, 'rgba(60,28,16,0.26)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rr * (0.9 + r() * 0.3), rr * (0.8 + r() * 0.3), r() * 3, 0, 7);
    ctx.fill();
  }

  // 3 · el verdet: taques verdes, només on el soroll ho vol, mai a tot el metall
  const verdet = soroll(mida, mida, 14, r);
  const verdet2 = soroll(mida, mida, 40, r);
  const im2 = ctx.getImageData(0, 0, mida, mida);
  const d2 = im2.data;
  const [vr, vg, vb] = hex2rgb(COURE.verdet);
  for (let i = 0, p = 0; i < d2.length; i += 4, p++) {
    const v = verdet[p] * 0.68 + verdet2[p] * 0.32;
    const t = Math.max(0, (v - 0.56) * 3.2);            // només els pics
    if (t <= 0) continue;
    const a = Math.min(0.72, t * 0.8);
    d2[i] += (vr - d2[i]) * a;
    d2[i + 1] += (vg - d2[i + 1]) * a;
    d2[i + 2] += (vb - d2[i + 2]) * a;
  }
  ctx.putImageData(im2, 0, 0);

  // 4 · el fum i la sutja de baix, que és on toca el foc
  const fum = ctx.createLinearGradient(0, mida, 0, mida * 0.55);
  fum.addColorStop(0, 'rgba(28,18,14,0.55)');
  fum.addColorStop(0.5, 'rgba(28,18,14,0.22)');
  fum.addColorStop(1, 'rgba(28,18,14,0)');
  ctx.fillStyle = fum; ctx.fillRect(0, 0, mida, mida);
  for (let k = 0; k < 26; k++) {
    const x = r() * mida; const y = mida * (0.6 + r() * 0.4);
    const rr = mida * (0.01 + r() * 0.03);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, 'rgba(24,14,10,0.30)');
    g.addColorStop(1, 'rgba(24,14,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
  }

  // 5 · la lluentor de desgast: on es frega, el coure ix roig i polit
  for (let k = 0; k < 30; k++) {
    const x = r() * mida; const y = r() * mida;
    const rr = mida * (0.01 + r() * 0.022);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, 'rgba(255,226,190,0.22)');
    g.addColorStop(1, 'rgba(255,226,190,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
  }

  // 6 · gra fi, l'últim: sense això tot sembla plàstic
  const im3 = ctx.getImageData(0, 0, mida, mida);
  const d3 = im3.data; const r3 = rng(llavor + 77);
  for (let i = 0; i < d3.length; i += 4) {
    const v = (r3() - 0.5) * 9;
    d3[i] += v; d3[i + 1] += v * 0.9; d3[i + 2] += v * 0.8;
  }
  ctx.putImageData(im3, 0, 0);
  return c;
}

/**
 * Mapa de rugositat del coure: el verdet i el fum són aspres (0,9), el metall
 * polit i les zones de desgast són llises (0,22). És el que fa que el coure
 * tinga llum ací i no allà — i el que cap textura plana pot fer.
 */
export function crearCoureRugos({ mida = 512, llavor = 3 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + 913);
  const base = soroll(mida, mida, 18, r);
  const fi = soroll(mida, mida, 64, r);
  const im = ctx.createImageData(mida, mida);
  const d = im.data;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    // 0 = polit, 255 = aspre
    const v = 46 + (base[p] * 0.7 + fi[p] * 0.3) * 150;
    d[i] = d[i + 1] = d[i + 2] = v < 0 ? 0 : v > 255 ? 255 : v;
    d[i + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  // les vores i el cul més aspres
  const g = ctx.createLinearGradient(0, mida, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.10)');
  g.addColorStop(1, 'rgba(0,0,0,0.15)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, mida, mida);
  return c;
}

/* ─────────────────────────── les aigües ─────────────────────────── */

/**
 * L'almívar morat de la Perola: bull, fa vetes i escuma. No és aigua blava:
 * és caramels desfets, que és el que cou.
 */
export function crearAlmivar({ mida = 1024, llavor = 5 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + 331);
  ctx.fillStyle = '#3a1d4a'; ctx.fillRect(0, 0, mida, mida);
  const vet = soroll(mida, mida, 10, r);
  const vet2 = soroll(mida, mida, 34, r);
  const im = ctx.createImageData(mida, mida); const d = im.data;
  const a = hex2rgb('#4a2458'); const b = hex2rgb('#7c3f8f');
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const t = Math.max(0, Math.min(1, vet[p] * 0.7 + vet2[p] * 0.3));
    d[i] = a[0] + (b[0] - a[0]) * t;
    d[i + 1] = a[1] + (b[1] - a[1]) * t;
    d[i + 2] = a[2] + (b[2] - a[2]) * t;
    d[i + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  // bombolles: poques, de mides distintes, amb la vora clara
  for (let k = 0; k < 90; k++) {
    const x = r() * mida; const y = r() * mida; const rr = mida * (0.003 + r() * 0.012);
    ctx.strokeStyle = `rgba(214,168,232,${0.20 + r() * 0.35})`;
    ctx.lineWidth = Math.max(1, mida / 700);
    ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,235,255,0.10)';
    ctx.beginPath(); ctx.arc(x - rr * 0.3, y - rr * 0.3, rr * 0.5, 0, 7); ctx.fill();
  }
  return c;
}

/**
 * El vòrtex del Pou: maragda, concèntric, amb un reflex que no és una taca.
 * La «reflexió» ací és un degradat que va amb la càmera; el reflex de veritat
 * (mirall de l'escena) és del motor — i està previst en `MATERIALS.aigua`.
 */
export function crearVortex({ mida = 1024, llavor = 9 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + 57);
  ctx.fillStyle = '#123a34'; ctx.fillRect(0, 0, mida, mida);
  const cx = mida / 2; const cy = mida / 2;
  // anells concèntrics, desplaçats, com l'aigua que gira
  for (let k = 26; k >= 1; k--) {
    const rr = (k / 26) * mida * 0.52;
    ctx.strokeStyle = barreja('#123a34', '#3fbfa0', 0.10 + (1 - k / 26) * 0.55) + '';
    ctx.globalAlpha = 0.20 + (1 - k / 26) * 0.35;
    ctx.lineWidth = mida * (0.006 + r() * 0.012);
    ctx.beginPath();
    ctx.ellipse(cx + (r() - 0.5) * mida * 0.02, cy + (r() - 0.5) * mida * 0.02,
      rr, rr * (0.92 + r() * 0.12), r() * 0.5, 0, 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // el reflex: una banda corba de llum, no un punt
  const g = ctx.createLinearGradient(0, 0, mida, mida);
  g.addColorStop(0, 'rgba(180,255,232,0)');
  g.addColorStop(0.34, 'rgba(180,255,232,0.16)');
  g.addColorStop(0.46, 'rgba(230,255,246,0.30)');
  g.addColorStop(0.58, 'rgba(180,255,232,0.14)');
  g.addColorStop(1, 'rgba(180,255,232,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, mida, mida);
  // escuma als cantons
  for (let k = 0; k < 50; k++) {
    const a = r() * 7; const d0 = mida * (0.34 + r() * 0.20);
    const x = cx + Math.cos(a) * d0; const y = cy + Math.sin(a) * d0;
    const rr = mida * (0.004 + r() * 0.010);
    ctx.fillStyle = `rgba(226,255,244,${0.10 + r() * 0.28})`;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
  }
  return c;
}

/* ───────────────── l'entorn mínim: sense res a reflectir, el metall és negre ───────────────── */

/** Memòria cau de l'entorn (una textura per a tots els materials que el gasten). */
let CACHE_ENTORN = null;

/**
 * Un entorn equirectangular menut (64×32) pintat amb el que hi ha a la sala.
 *
 * **Per què existix:** al joc (`src/`) no hi ha `scene.environment` enlloc — només
 * el posen les fitxes HTML de `proves_visuals/`. Un material amb `metalness: 1`
 * i sense entorn **no té res a reflectir**: el coure polit de la Perola es queda
 * negre i només se li veuen els brillos dels focus. Està escrit al comentari del
 * material mateix («sense reflexos el coure viu es veu negre») i fins ara eixa
 * condició no es complia mai al joc.
 *
 * No és un HDR ni una foto: és el mínim perquè el metall tinga un cel fosc, un
 * caliu de fanal i un sòl on reflectir-se. Es fa servir com a `mat.envMap` dels
 * materials rics (coure, almívar, aigua) i es comparteix entre tots (una sola
 * textura per a tota la partida).
 *
 * @param {object} THREE mòdul de three
 * @param {{ample?: number, alt?: number}} [opcions]
 * @returns {import('three').DataTexture|null}
 */
export function entornRic(THREE, { ample = 64, alt = 32 } = {}) {
  if (!THREE?.DataTexture) return null;
  const cau = `${ample}x${alt}`;
  CACHE_ENTORN ??= new Map();
  if (CACHE_ENTORN.has(cau) && CACHE_ENTORN.get(cau).three === THREE) return CACHE_ENTORN.get(cau).tex;

  const dades = new Uint8Array(ample * alt * 4);
  const r = rng(4242);
  const TAU = Math.PI * 2;
  // Una sala de nit: sostre negre, una faixa calenta a l'horitzó, sòl negre i un
  // grapat de llums menudes. Tot en LDR: al coure li basta per a tindre reflex.
  const focus = [
    { ang: 1.10, v: 0.30, radi: 0.20, color: [255, 226, 176], força: 2.60 },
    { ang: 1.55, v: 0.26, radi: 0.34, color: [210, 150, 82], força: 0.85 },
    { ang: 4.30, v: 0.46, radi: 0.55, color: [124, 148, 178], força: 0.55 },
    { ang: 2.75, v: 0.62, radi: 0.60, color: [140, 84, 44], força: 0.45 },
  ];
  const perfils = [
    [0.00, [10, 8, 7]],      // sostre
    [0.34, [26, 18, 13]],
    [0.48, [92, 56, 30]],    // l'horitzó de la sala
    [0.62, [44, 26, 15]],
    [1.00, [7, 5, 5]],       // sòl
  ];
  const mostreig = (v) => {
    for (let k = 1; k < perfils.length; k++) {
      if (v <= perfils[k][0]) {
        const [v0, c0] = perfils[k - 1]; const [v1, c1] = perfils[k];
        const t = (v - v0) / (v1 - v0);
        return c0.map((c, j) => c + (c1[j] - c) * t);
      }
    }
    return perfils[perfils.length - 1][1];
  };
  for (let y = 0; y < alt; y++) {
    const v = y / (alt - 1);                       // 0 = cel, 1 = sòl
    for (let x = 0; x < ample; x++) {
      const ang = (x / ample) * TAU;
      let rgb = mostreig(v);
      for (const f of focus) {
        let d = Math.abs(ang - f.ang);
        d = Math.min(d, TAU - d);                   // distància al focus, embolcallada
        const dv = Math.abs(v - f.v);
        const q = Math.exp(-((d * d) / (f.radi * f.radi) + (dv * dv) / (f.radi * f.radi * 0.7)));
        const w = q * f.força;
        rgb = rgb.map((c, k) => c + f.color[k] * w);
      }
      const gra = (r() - 0.5) * 5;                  // gra fi: que no siga un degradat de plàstic
      const i = (y * ample + x) * 4;
      dades[i] = Math.max(0, Math.min(255, Math.round(rgb[0] + gra)));
      dades[i + 1] = Math.max(0, Math.min(255, Math.round(rgb[1] + gra)));
      dades[i + 2] = Math.max(0, Math.min(255, Math.round(rgb[2] + gra)));
      dades[i + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(dades, ample, alt, THREE.RGBAFormat);
  tex.name = 'env_ric_sala';
  if (THREE.EquirectangularReflectionMapping !== undefined) {
    tex.mapping = THREE.EquirectangularReflectionMapping;
  }
  if (THREE.SRGBColorSpace !== undefined) tex.colorSpace = THREE.SRGBColorSpace;
  // three r170 convertix l'equirectangular a CubeUV (PMREM) la primera volta que
  // el material entra al programa, i eixa conversió hereta el filtre. Ambient
  // DataTexture=Nearest per defecte: el reflex eixiria a blocs de 64x32.
  if (THREE.LinearFilter !== undefined) { tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; }
  tex.generateMipmaps = false;
  // La longitud 0 i la 2*pi són la mateixa ratlla: sense RepeatWrapping queda
  // una costura de píxels al clatell dels objectes.
  if (THREE.RepeatWrapping !== undefined) tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  tex.userData = { ...(tex.userData ?? {}), propi: true, r23Entorn: 'sala' };
  CACHE_ENTORN.set(cau, { three: THREE, tex });
  return tex;
}

/* ─────────────────────────── els descriptors PBR ─────────────────────────── */

/**
 * El que el motor ha de posar a cada material. Si només pot posar-hi una cosa,
 * que siga `metalness` i `roughness`: és el que separa el metall del plàstic.
 */
export const MATERIALS = Object.freeze({
  coure: Object.freeze({
    metalness: 1, roughness: 0.42, envMapIntensity: 1.15,
    color: 0xffffff, nota: 'coure polit amb verdet: la rugositat ve del mapa',
  }),
  almivar: Object.freeze({
    metalness: 0.05, roughness: 0.22, envMapIntensity: 0.7, clearcoat: 1,
    color: 0xffffff, nota: 'almívar bullint: poc metall, molt lluent',
  }),
  aigua: Object.freeze({
    metalness: 0.25, roughness: 0.10, envMapIntensity: 1.35,
    color: 0xffffff, nota: 'aigua del pou: rugositat baixa i molta llum d\'entorn',
  }),
});

/**
 * Mou l'aigua: dos offsets encreuats i una rotació lenta. És el mínim que fa
 * que l'aigua semble que corre i no una fotografia.
 */
export function animarAigua(tex, t) {
  if (!tex?.offset) return;
  const s = Number(t) || 0;
  tex.offset.x = (s * 0.031) % 1;
  tex.offset.y = (s * 0.019 + Math.sin(s * 0.7) * 0.01) % 1;
  if (tex.rotation !== undefined && tex.center?.set) {
    tex.center.set(0.5, 0.5);
    tex.rotation = (s * 0.05) % (Math.PI * 2);
  }
}

/* ─────────────────────────── el hook ─────────────────────────── */

const MATERIALS_RICS = /^mat_(coure|almivar|aigua|brasa)$/;

/**
 * El color amb què `prepararPeca` pinta cada metall dins de la geometria fusionada del
 * moble (colors per vèrtex, no textura). És el que permet reconéixer **la part** de coure
 * o d'aigua d'una malla que és tota una peça.
 */
export const COLOR_OBJECTIU = Object.freeze({
  coure: 0xb8733a,   // PALETA.coure (el perol de 24 segments)
  aigua: 0x3fd08a,   // PALETA.pou (vòrtex maragda, bombolles i halo del portal)
  almivar: 0x9b5fc0, // PALETA.magia (l'almívar morat que bull)
  brasa: 0xff8a1f,   // PALETA.foc (les brases del fogó)
});

/**
 * R23.4c · Les regles «per malla»: al joc cada moble és **un sol Mesh fusionat** amb un
 * atles i colors per vèrtex, així que no hi ha `mat_coure` enlloc. Estes regles reconeixen
 * la malla pel nom (`perola`, `pou`, …). L'orde importa: la primera que encerta, guanya.
 *
 * **Guarda negativa** (lliçó del porter: `sols_sol_perola terreny mat_sol_perola` es tornava
 * coure i `pila_caramels` es tornava almívar): si el nom parla de sòl, terra, rajola, paret,
 * vora o marge, **no és metall**, diga el que diga la paraula del darrere. I l'almívar només
 * si el nom diu *almivar*: un grapat de caramels no és un doll de mel.
 */
const NO_ES_METALL = '^(?!.*(?:sol_|sols_|terreny|terra|rajola|parets?|vora|marge))';

export const REGLES_MALLA = Object.freeze([
  Object.freeze({
    clau: 'coure',
    color: COLOR_OBJECTIU.coure,
    // IAGUS 30/10 · R23.4b · La Perola de la partida no duu `PALETA.coure` (0xb8733a) sinó
    // `PALETA.or` (0xd9a441) a les parts de metall: mesurat, dels 20.922 vèrtexs de
    // `moble_perola` no n'hi ha cap que coincidisca amb el coure i 6.072 que són or. Amb una
    // sola àncora la regla no trobava res i la Perola es quedava sense metall (porter h6h
    // [24]/[27]). L'or s'accepta com a segona àncora **només per a perols i calderes**, i el
    // material que es pinta damunt és el coure ric: la Perola queda de coure, com mana R10.2.2.
    // Si CAIXA/Claude volen la Perola daurada, es lleva esta línia i prou.
    ancores: Object.freeze([0xb8733a, 0xd9a441]),
    patro: new RegExp(NO_ES_METALL + '.*(?:perol|calder|caldera|olla|cassola)', 'i'),
  }),
  Object.freeze({
    clau: 'aigua',
    color: COLOR_OBJECTIU.aigua,
    patro: new RegExp(NO_ES_METALL + '.*(?:(?:^|[^a-z])pou(?:[^a-z]|$)|poua|pozo|vortex|remoli)', 'i'),
    // L'halo de portal arran de terra (y≈0,02) no és aigua: és una llum. Així el vòrtex
    // es torna aigua rica i l'halo es queda maragda enlluernador, com mana el V-06.
    desgranat: Object.freeze({ yMin: 0.10 }),
  }),
  Object.freeze({
    clau: 'almivar',
    color: COLOR_OBJECTIU.almivar,
    patro: new RegExp(NO_ES_METALL + '.*almivar', 'i'),
  }),
  Object.freeze({
    clau: 'brasa',
    color: COLOR_OBJECTIU.brasa,
    patro: new RegExp(NO_ES_METALL + '.*(?:brasa|brases|llar|foguer)', 'i'),
  }),
]);

/** Claus que `aplicarMetalls` sap vestir (les que tenen dibuix propi). */
const CLAUS_AMB_DIBUIX = Object.freeze(['coure', 'almivar', 'aigua']);

/** Textures ja fetes, per no pintar 1024² dos voltes: `clau|repeticions` → textura. */
const CACHE_TEXTURES = new Map();

/** Geometria → Map(clau → parts). La geometria dels mobles es compartix entre còpies. */
const CACHE_PARTS = new WeakMap();

/**
 * Quin material ric toca a una clau. Es crea **de zero** (no clonat del moble) perquè el
 * moble pinta amb colors de vèrtex i el metall ric no n'ha de dur: si no, el coure es
 * multiplicaria per si mateix i eixiria negre.
 *
 * @param {typeof import('three')} THREE
 * @param {'coure'|'almivar'|'aigua'} clau
 * @param {number} [repeticions]
 * @returns {import('three').MeshStandardMaterial|null}
 */
export function crearMaterialRic(THREE, clau, repeticions = 1) {
  if (!THREE?.CanvasTexture || !CLAUS_AMB_DIBUIX.includes(clau)) return null;
  const tex = (nom, crear, srgb) => {
    const cau = `${nom}|${repeticions}`;
    if (!CACHE_TEXTURES.has(cau)) {
      const t = new THREE.CanvasTexture(crear({ mida: 512 }));
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeticions, repeticions);
      t.anisotropy = 4;
      if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      CACHE_TEXTURES.set(cau, t);
    }
    return CACHE_TEXTURES.get(cau);
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: false });
  if (clau === 'coure') {
    mat.map = tex('coure', crearCoure, true);
    mat.roughnessMap = tex('coure_rugos', crearCoureRugos, false);
    // El mateix gravat regula la reflexió i el relleu del martellejat.
    mat.bumpMap = mat.roughnessMap;
    mat.bumpScale = 0.012;
    mat.metalness = 0.84;
    mat.roughness = 0.74;      // el mapa encara matisa: 0,74 × mapa
    mat.envMapIntensity = 2.10; // sense reflexos el coure viu es veu negre
  } else if (clau === 'almivar') {
    mat.map = tex('almivar', crearAlmivar, true);
    mat.roughness = 0.22;
    mat.metalness = 0.05;
    mat.envMapIntensity = 0.7;
  } else {
    mat.map = tex('aigua', crearVortex, true);
    mat.roughness = 0.10;
    mat.metalness = 0.25;
    mat.envMapIntensity = 1.35;
  }
  /* Sense entorn, `metalness: 1` no té res a reflectir i el coure es veu negre.
     Este és el forat que tapava el comentari de dalt d'`envMapIntensity`: al joc
     no hi havia cap `scene.environment`. Es penja l'entorn propi del material, i
     si algun dia l'escena en té un, el de l'escena mana (no es toca ací). */
  const entorn = entornRic(THREE);
  if (entorn) {
    mat.envMap = entorn;
    mat.needsUpdate = true;
  }
  mat.name = `mat_{rich}_${clau}`.replace('{rich}', 'ric');
  mat.userData = { r23Metall: true, r23Clau: clau };
  return mat;
}

/* ───────────────────── desgranar una malla fusionada ───────────────────── */

/** Un color de vèrtex coincidix amb el del metall si, escalat, no se'n separa gens. */
function coincidixColor(r, g, b, t, tolerancia, margeOmbra) {
  const tt = t.r * t.r + t.g * t.g + t.b * t.b;
  if (tt < 1e-6) return false;
  const k = (r * t.r + g * t.g + b * t.b) / tt;
  // `prepararPeca` fosqueix la part baixa de cada peça (`ombraBaix`): el coure del cul
  // del perol és el mateix coure un 20 % més fosc, i no ha de quedar-se sense vestir.
  if (k < 1 - margeOmbra || k > 1.02) return false;
  return (
    Math.abs(r - t.r * k) <= tolerancia &&
    Math.abs(g - t.g * k) <= tolerancia &&
    Math.abs(b - t.b * k) <= tolerancia
  );
}

/** Copia un grapat de triangles a una geometria nova, amb position/normal/uv/color. */
function subGeometria(font, tris, THREE) {
  const n = tris.length;
  const pos = font.attributes.position;
  const nor = font.attributes.normal;
  const uv = font.attributes.uv;
  const col = font.attributes.color;
  const p = new Float32Array(n * 9);
  const nr = new Float32Array(n * 9);
  const c = new Float32Array(n * 9);
  const u = uv ? new Float32Array(n * 6) : null;
  for (let k = 0; k < n; k++) {
    const a = tris[k] * 3;
    for (let v = 0; v < 3; v++) {
      const i = a + v;
      p[k * 9 + v * 3] = pos.getX(i);
      p[k * 9 + v * 3 + 1] = pos.getY(i);
      p[k * 9 + v * 3 + 2] = pos.getZ(i);
      if (nor) {
        nr[k * 9 + v * 3] = nor.getX(i);
        nr[k * 9 + v * 3 + 1] = nor.getY(i);
        nr[k * 9 + v * 3 + 2] = nor.getZ(i);
      }
      c[k * 9 + v * 3] = col.getX(i);
      c[k * 9 + v * 3 + 1] = col.getY(i);
      c[k * 9 + v * 3 + 2] = col.getZ(i);
      if (u) {
        u[k * 6 + v * 2] = uv.getX(i);
        u[k * 6 + v * 2 + 1] = uv.getY(i);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  if (u) g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/**
 * **Partix** una malla fusionada en dos: les cares del metall i la resta. No toca la malla:
 * només torna les dos geometries (i les guarda a la memòria cau, perquè la mateixa geometria
 * la compartixen totes les còpies del moble).
 *
 * @param {import('three').Mesh} malla
 * @param {typeof import('three')} THREE
 * @param {'coure'|'almivar'|'aigua'} clau
 * @param {{color?: number, tolerancia?: number, margeOmbra?: number, yMin?: number, yMax?: number}} [opcions]
 * @returns {{sel: object, resta: object, triangles: number, total: number}|null}
 */
export function prepararDesgranat(malla, THREE, clau, {
  color = COLOR_OBJECTIU[clau], colors = null, tolerancia = 0.06, margeOmbra = 0.30,
  yMin = -Infinity, yMax = Infinity,
} = {}) {
  // IAGUS 30/10 · R23.4b · Els mobles del joc (`moble_perola`, `moble_pou`) són
  // **InstancedMesh**: abans es descartaven ací i es quedaven sense metall. El desgranat
  // funciona igual (la geometria és compartida i els colors de vèrtex hi són); el que canvia
  // és com es penja la part rica, i això ho resol `aplicarDesgranat`.
  if (!malla?.isMesh || !CLAUS_AMB_DIBUIX.includes(clau)) return null;
  const geo = malla.geometry;
  if (!geo?.attributes?.position || !geo.attributes?.color) return null;
  const ancores = (Array.isArray(colors) && colors.length ? colors : [color]);
  const cauClau = `${clau}|${ancores.join('+')}|${tolerancia}|${margeOmbra}|${yMin}|${yMax}`;
  let cau = CACHE_PARTS.get(geo);
  if (!cau) { cau = new Map(); CACHE_PARTS.set(geo, cau); }
  if (cau.has(cauClau)) return cau.get(cauClau);

  const font = geo.index ? geo.toNonIndexed() : geo;
  const pos = font.attributes.position;
  const col = font.attributes.color;
  const total = Math.floor(pos.count / 3);
  const ts = ancores.map((c) => new THREE.Color(c));
  const sel = [];
  const resta = [];
  for (let i = 0; i < total; i++) {
    const a = i * 3;
    const r = (col.getX(a) + col.getX(a + 1) + col.getX(a + 2)) / 3;
    const g = (col.getY(a) + col.getY(a + 1) + col.getY(a + 2)) / 3;
    const b = (col.getZ(a) + col.getZ(a + 1) + col.getZ(a + 2)) / 3;
    const y = (pos.getY(a) + pos.getY(a + 1) + pos.getY(a + 2)) / 3;
    if (y >= yMin && y <= yMax && ts.some((t) => coincidixColor(r, g, b, t, tolerancia, margeOmbra))) sel.push(i);
    else resta.push(i);
  }
  // Si no hi ha res, o ho és tot, no desgranem: la via de la malla sencera ho fa millor.
  if (sel.length === 0 || resta.length === 0) {
    if (font !== geo) font.dispose();
    cau.set(cauClau, null);
    return null;
  }
  const parts = {
    sel: subGeometria(font, sel, THREE),
    resta: subGeometria(font, resta, THREE),
    triangles: sel.length,
    total,
  };
  // En separar el metall deixa d’usar l’atles de 4 × 4. Recuperem la superfície
  // completa de la textura perquè el martellejat no quede ampliat en un racó.
  const uv = parts.sel.attributes.uv;
  if (clau === 'coure' && uv) {
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      if (u >= 0.25 && u <= 0.5 && v >= 0.5 && v <= 0.75) {
        uv.setXY(i, (u - 0.28125) / 0.1875, (v - 0.53125) / 0.1875);
      }
    }
  }
  if (font !== geo) font.dispose();
  cau.set(cauClau, parts);
  return parts;
}

/**
 * **Vesteix només la part de metall** d'una malla fusionada: les cares del coure (o de
 * l'aigua) se'n van a una malla filla amb el material ric, i la malla mare es queda amb la
 * resta i el material d'atles de sempre. Així el perol de coure té coure martellejat **i**
 * el seu pedestal gòtic de pedra, i el pou té vòrtex d'aigua sense tornar-se'l tot aigua.
 *
 * @param {import('three').Mesh} malla
 * @param {typeof import('three')} THREE
 * @param {'coure'|'almivar'|'aigua'} clau
 * @param {object} [opcions] les de `prepararDesgranat` més `{repeticions, parts}` (parts per a
 *        qui ja les tinga: `aplicarMetalls` les prepara abans de recórrer l'escena, perquè
 *        afegir un fill dins d'un `traverse` el torna a recórrer).
 * @returns {{triangles: number, total: number, malla: object}|null}
 */
export function aplicarDesgranat(malla, THREE, clau, {
  repeticions = 1, parts = null, nom = null, ...opcions
} = {}) {
  if (!malla?.isMesh) return null;
  const p = parts ?? prepararDesgranat(malla, THREE, clau, opcions);
  if (!p) return null;
  if (malla.userData?.r23Metall === `desgranat_${clau}`) return { triangles: p.triangles, total: p.total, malla: null };
  const mat = crearMaterialRic(THREE, clau, repeticions);
  if (!mat) return null;
  const nomFill = `${malla.name || nom || 'malla'}_${clau}`;
  let fill = null;
  if (malla.isInstancedMesh) {
    // La part de metall s'ha de repetir una volta per instància. Un fill normal es pintaria
    // una sola volta en l'origen, així que es crea un altre `InstancedMesh` germà, amb la
    // mateixa `instanceMatrix` i la mateixa transformació de l'objecte.
    fill = new THREE.InstancedMesh(p.sel, mat, malla.count);
    fill.instanceMatrix = malla.instanceMatrix.clone();
    fill.instanceMatrix.needsUpdate = true;
    if (malla.instanceColor && fill.instanceColor !== undefined) fill.instanceColor = malla.instanceColor.clone();
    fill.name = nomFill;
    fill.position.copy(malla.position);
    fill.quaternion.copy(malla.quaternion);
    fill.scale.copy(malla.scale);
    fill.matrixAutoUpdate = malla.matrixAutoUpdate;
    fill.frustumCulled = malla.frustumCulled;
    fill.userData = { r23Metall: clau, r23Desgranat: true };
    (malla.parent ?? malla).add(fill);
  } else {
    fill = new THREE.Mesh(p.sel, mat);
    fill.name = nomFill;
    fill.userData = { r23Metall: clau, r23Desgranat: true };
    malla.add(fill);
  }
  fill.castShadow = malla.castShadow;
  fill.receiveShadow = malla.receiveShadow;
  malla.geometry = p.resta;
  malla.userData = { ...(malla.userData ?? {}), r23Metall: `desgranat_${clau}`, r23Fill: fill.name };
  return { triangles: p.triangles, total: p.total, malla: fill };
}

/**
 * Post-pass amb **tres vies**, perquè el joc i la prova no són iguals:
 *
 * 1. **Per nom de material** (R23.4): canvia `mat_coure`, `mat_almivar`, `mat_aigua` i
 *    `mat_brasa` (la manera de `materials.js`) i no toca res més.
 * 2. **Desgranat** (R23.4c, la bona): la malla del moble és **una sola peça fusionada** amb
 *    colors per vèrtex. En compte de pintar-la tota, se separen les cares que duen el color
 *    del metall i estes, i només estes, es visten amb el material ric.
 * 3. **Per malla sencera** (R23.4b, la de recanvi): si no hi ha colors de vèrtex, es clona el
 *    material de la malla i se li posa el dibuix ric, sense repintar les altres malles que
 *    compartixen material.
 *
 * @param {import('three').Object3D} escena
 * @param {typeof import('three')} THREE
 * @param {{repeticions?: number, perMalla?: boolean, clonar?: boolean, desgranar?: boolean,
 *          tolerancia?: number, margeOmbra?: number,
 *          regles?: ReadonlyArray<{clau:string,patro:RegExp,color?:number,desgranat?:object}>}} [opcions]
 * @returns {{canviats: number, noms: string[], perMalla: Array, desgranats: Array, materials: number}}
 */
export function aplicarMetalls(escena, THREE, {
  repeticions = 1, perMalla = false, clonar = true, desgranar = true,
  tolerancia = 0.06, margeOmbra = 0.30, regles = REGLES_MALLA,
} = {}) {
  const out = { canviats: 0, noms: [], perMalla: [], desgranats: [], materials: 0 };
  if (!escena?.traverse || !THREE?.CanvasTexture) return out;

  /** Vesteix un material sencer (via 1 i 3). Torna cert si l'ha canviat. */
  const vestir = (mat, clau) => {
    if (!mat || mat.userData?.r23Metall) return false;
    if (!CLAUS_AMB_DIBUIX.includes(clau)) return false;
    const ric = crearMaterialRic(THREE, clau, repeticions);
    if (!ric) return false;
    mat.map = ric.map;
    if (clau === 'coure') {
      mat.roughnessMap = ric.roughnessMap;
      mat.bumpMap = ric.bumpMap;
      mat.bumpScale = ric.bumpScale;
    }
    mat.roughness = ric.roughness;
    mat.metalness = ric.metalness;
    mat.envMapIntensity = ric.envMapIntensity;
    if (ric.envMap) mat.envMap = ric.envMap;
    // La malla mare pot dur colors de vèrtex: si no els llevem, el coure es multiplica per si
    // mateix i eixiria negre. (El material ric es crea net; este és el de la malla sencera.)
    if ('vertexColors' in mat) mat.vertexColors = false;
    mat.color?.setHex(0xffffff);
    mat.userData = { ...(mat.userData ?? {}), r23Metall: true, r23Clau: clau };
    mat.needsUpdate = true;
    if (!out.noms.includes(clau)) out.noms.push(clau);
    out.canviats++;
    return true;
  };

  /** Els desgranats s'afigen DESPRÉS del `traverse` (afegir un fill dins el recorr). */
  const pendents = [];

  escena.traverse((obj) => {
    if (!obj.isMesh) return;
    const mat = obj.material;
    if (!mat || Array.isArray(mat)) return;

    // via 1 · el material ja es diu com toca
    const nomMat = mat.name ?? '';
    if (nomMat && MATERIALS_RICS.test(nomMat)) {
      vestir(mat, nomMat.replace(/^mat_/, ''));
      return;
    }

    // via 2 · la malla és un moble amb el metall pintat a dins
    if (!perMalla || obj.userData?.r23Metall || mat.userData?.r23Metall) return;
    const pistes = [obj.name, obj.userData?.moble, obj.parent?.name, mat.name]
      .filter((x) => typeof x === 'string' && x.length > 0).join(' ');
    if (!pistes) return;
    const regla = regles.find((r) => r.patro.test(pistes));
    if (!regla) return;

    if (desgranar) {
      const opcions = {
        color: regla.color ?? COLOR_OBJECTIU[regla.clau],
        colors: regla.ancores ?? null,
        tolerancia, margeOmbra, ...(regla.desgranat ?? {}),
      };
      const parts = prepararDesgranat(obj, THREE, regla.clau, opcions);
      if (parts) {
        pendents.push({ malla: obj, clau: regla.clau, parts, nom: pistes.trim() });
        return;
      }
    }

    // via 3 · la malla sencera (recanvi)
    if (materialSenseColorDeVertex(obj)) {
      const clon = clonar ? mat.clone() : mat;
      clon.userData = { ...(clon.userData ?? {}) };
      if (!vestir(clon, regla.clau)) { if (clon !== mat) clon.dispose?.(); return; }
      obj.material = clon;
      obj.userData = { ...(obj.userData ?? {}), r23Metall: regla.clau };
      out.materials++;
      out.perMalla.push({ nom: pistes.trim(), clau: regla.clau });
    }
  });

  for (const p of pendents) {
    const fet = aplicarDesgranat(p.malla, THREE, p.clau, { repeticions, parts: p.parts });
    if (!fet) continue;
    // IAGUS 30/10: la malla mare queda marcada. Amb això `aplicarBellesaR23` pot saber si
    // encara hi ha mobles per vestir (el món es construïx a poc a poc) sense repassar-ho tot
    // a cegues, i una segona passada no torna a desgranar el mateix moble.
    p.malla.userData = { ...(p.malla.userData ?? {}), r23Metall: p.clau };
    out.canviats++;
    out.materials++;
    if (!out.noms.includes(p.clau)) out.noms.push(p.clau);
    out.desgranats.push({ nom: p.nom, clau: p.clau, triangles: fet.triangles, total: fet.total });
  }
  return out;
}

/** Cert si la malla no duu colors de vèrtex (aleshores pintar-la sencera no multiplica res). */
function materialSenseColorDeVertex(obj) {
  return !obj?.geometry?.attributes?.color;
}

/**
 * Vesteix **una** malla concreta amb un material ric (per a qui preferisca cridar-ho a mà).
 * @param {import('three').Mesh} malla
 * @param {typeof import('three')} THREE
 * @param {'coure'|'almivar'|'aigua'} clau
 * @param {{repeticions?: number, clonar?: boolean, desgranar?: boolean}} [opcions]
 * @returns {boolean} cert si ha canviat alguna cosa
 */
export function aplicarMetallsAMalla(malla, THREE, clau, {
  repeticions = 1, clonar = true, desgranar = true,
} = {}) {
  if (!malla?.isMesh || !THREE?.CanvasTexture || !CLAUS_AMB_DIBUIX.includes(clau)) return false;
  if (desgranar && aplicarDesgranat(malla, THREE, clau, { repeticions })) return true;
  const base = malla.material;
  if (!base || Array.isArray(base) || base.userData?.r23Metall) return false;
  const ric = crearMaterialRic(THREE, clau, repeticions);
  if (!ric) return false;
  const mat = clonar ? base.clone() : base;
  mat.map = ric.map;
  if (clau === 'coure') {
    mat.roughnessMap = ric.roughnessMap;
    mat.bumpMap = ric.bumpMap;
    mat.bumpScale = ric.bumpScale;
  }
  mat.roughness = ric.roughness;
  mat.metalness = ric.metalness;
  mat.envMapIntensity = ric.envMapIntensity;
  if ('vertexColors' in mat) mat.vertexColors = false;
  mat.color?.setHex(0xffffff);
  mat.userData = { ...(mat.userData ?? {}), r23Metall: true, r23Clau: clau };
  mat.needsUpdate = true;
  malla.material = mat;
  malla.userData = { ...(malla.userData ?? {}), r23Metall: clau };
  return true;
}

export const VERSIO_METALLS = '23.4.2';
export const LLISTA_MATERIALS = Object.freeze(Object.keys(MATERIALS));
export default {
  crearCoure, crearCoureRugos, crearAlmivar, crearVortex, animarAigua,
  crearMaterialRic, prepararDesgranat, aplicarDesgranat,
  aplicarMetalls, aplicarMetallsAMalla,
  MATERIALS, COURE, COLOR_OBJECTIU, REGLES_MALLA, VERSIO_METALLS,
};
