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
 * R23.4b · Les regles «per malla»: al joc cada moble és **un sol Mesh fusionat** amb un atles
 * i colors per vèrtex, així que no hi ha `mat_coure` enlloc. Estes regles reconeixen la malla
 * pel nom (`perola`, `pou`, …) i li posen el material ric a ella.
 * L'orde importa: la primera que encerta, guanya.
 */
export const REGLES_MALLA = Object.freeze([
  Object.freeze({ clau: 'coure', patro: /perol|calder|caldera|olla|cassola/i }),
  Object.freeze({ clau: 'aigua', patro: /(^|[^a-z])pou([^a-z]|$)|poua|pozo|vortex|remoli/i }),
  Object.freeze({ clau: 'almivar', patro: /almivar|caramel/i }),
  Object.freeze({ clau: 'brasa', patro: /brasa|brases|llar|foguer/i }),
]);

/** Claus que `aplicarMetalls` sap vestir (les que tenen dibuix propi). */
const CLAUS_AMB_DIBUIX = Object.freeze(['coure', 'almivar', 'aigua']);

/**
 * Post-pass amb **dos vies**, perquè el joc i la prova no són iguals:
 *
 * 1. **Per nom de material** (la de R23.4): canvia `mat_coure`, `mat_almivar`, `mat_aigua` i
 *    `mat_brasa` (la manera de `materials.js`) i no toca res més.
 * 2. **Per malla** (nova, R23.4b, `perMalla: true`): al joc cada moble és **un sol Mesh fusionat**
 *    amb atles i colors per vèrtex, i eixos materials no existixen. Ací es reconeix la malla pel
 *    nom (`perola`, `calder`, `olla`, `pou`, `vortex`, …) i se li posa un **clon** del seu material
 *    amb el dibuix ric, sense repintar les altres malles que comparteixen el material.
 *
 * @param {import('three').Object3D} escena
 * @param {typeof import('three')} THREE
 * @param {{repeticions?: number, perMalla?: boolean, clonar?: boolean, regles?: ReadonlyArray<{clau:string,patro:RegExp}>}} [opcions]
 * @returns {{canviats: number, noms: string[], perMalla: Array<{nom:string,clau:string}>, materials: number}}
 */
export function aplicarMetalls(escena, THREE, {
  repeticions = 1, perMalla = false, clonar = true, regles = REGLES_MALLA,
} = {}) {
  const out = { canviats: 0, noms: [], perMalla: [], materials: 0 };
  if (!escena?.traverse || !THREE?.CanvasTexture) return out;
  const cache = new Map();
  const tex = (clau, canvas, srgb) => {
    if (!cache.has(clau)) {
      const t = new THREE.CanvasTexture(canvas);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeticions, repeticions);
      t.anisotropy = 4;
      if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      cache.set(clau, t);
    }
    return cache.get(clau);
  };

  /** Vesteix un material (es compartix entre les dos vies). Torna cert si l'ha canviat. */
  const vestir = (mat, clau) => {
    if (!mat || mat.userData?.r23Metall) return false;
    if (!CLAUS_AMB_DIBUIX.includes(clau)) return false;
    if (clau === 'coure') {
      mat.map = tex('coure', crearCoure(), true);
      mat.roughnessMap = tex('coure_rugos', crearCoureRugos(), false);
      mat.roughness = 1;                      // la del mapa dona el detall
      mat.metalness = 1;
      mat.envMapIntensity = 1.15;
    } else if (clau === 'almivar') {
      mat.map = tex('almivar', crearAlmivar(), true);
      mat.roughness = 0.22; mat.metalness = 0.05; mat.envMapIntensity = 0.7;
    } else {
      mat.map = tex('aigua', crearVortex(), true);
      mat.roughness = 0.10; mat.metalness = 0.25; mat.envMapIntensity = 1.35;
    }
    mat.color?.setHex(0xffffff);
    mat.userData = { ...(mat.userData ?? {}), r23Metall: true, r23Clau: clau };
    mat.needsUpdate = true;
    if (!out.noms.includes(clau)) out.noms.push(clau);
    out.canviats++;
    return true;
  };

  escena.traverse((obj) => {
    if (!obj.isMesh) return;
    const mat = obj.material;
    if (!mat || Array.isArray(mat)) return;

    // via 1 · el material ja es diu com toca
    const nom = mat.name ?? '';
    if (nom && MATERIALS_RICS.test(nom)) {
      vestir(mat, nom.replace(/^mat_/, ''));
      return;
    }

    // via 2 · la malla es diu com un moble (perola, pou, …)
    if (!perMalla || mat.userData?.r23Metall) return;
    const pistes = [obj.name, obj.userData?.moble, obj.parent?.name, mat.name]
      .filter((x) => typeof x === 'string' && x.length > 0).join(' ');
    if (!pistes) return;
    const regla = regles.find((r) => r.patro.test(pistes));
    if (!regla) return;
    const clon = clonar ? mat.clone() : mat;
    clon.userData = { ...(clon.userData ?? {}) };
    if (!vestir(clon, regla.clau)) { if (clon !== mat) clon.dispose?.(); return; }
    obj.material = clon;
    obj.userData = { ...(obj.userData ?? {}), r23Metall: regla.clau };
    out.materials++;
    out.perMalla.push({ nom: pistes.trim(), clau: regla.clau });
  });
  return out;
}

/**
 * Vesteix **una** malla concreta amb un material ric (per a qui preferisca cridar-ho a mà).
 * @param {import('three').Mesh} malla
 * @param {typeof import('three')} THREE
 * @param {'coure'|'almivar'|'aigua'} clau
 * @param {{repeticions?: number, clonar?: boolean}} [opcions]
 * @returns {boolean} cert si ha canviat alguna cosa
 */
export function aplicarMetallsAMalla(malla, THREE, clau, { repeticions = 1, clonar = true } = {}) {
  if (!malla?.isMesh || !THREE?.CanvasTexture || !CLAUS_AMB_DIBUIX.includes(clau)) return false;
  const base = malla.material;
  if (!base || Array.isArray(base) || base.userData?.r23Metall) return false;
  const mat = clonar ? base.clone() : base;
  const t = (canvas, srgb) => {
    const ct = new THREE.CanvasTexture(canvas);
    ct.wrapS = THREE.RepeatWrapping;
    ct.wrapT = THREE.RepeatWrapping;
    ct.repeat.set(repeticions, repeticions);
    ct.anisotropy = 4;
    if (srgb && THREE.SRGBColorSpace) ct.colorSpace = THREE.SRGBColorSpace;
    return ct;
  };
  if (clau === 'coure') {
    mat.map = t(crearCoure(), true);
    mat.roughnessMap = t(crearCoureRugos(), false);
    mat.roughness = 1; mat.metalness = 1; mat.envMapIntensity = 1.15;
  } else if (clau === 'almivar') {
    mat.map = t(crearAlmivar(), true);
    mat.roughness = 0.22; mat.metalness = 0.05; mat.envMapIntensity = 0.7;
  } else {
    mat.map = t(crearVortex(), true);
    mat.roughness = 0.10; mat.metalness = 0.25; mat.envMapIntensity = 1.35;
  }
  mat.color?.setHex(0xffffff);
  mat.userData = { ...(mat.userData ?? {}), r23Metall: true, r23Clau: clau };
  mat.needsUpdate = true;
  malla.material = mat;
  malla.userData = { ...(malla.userData ?? {}), r23Metall: clau };
  return true;
}

export const VERSIO_METALLS = '23.4.1';
export const LLISTA_MATERIALS = Object.freeze(Object.keys(MATERIALS));
export default { crearCoure, crearCoureRugos, crearAlmivar, crearVortex, animarAigua, aplicarMetalls, aplicarMetallsAMalla, MATERIALS, COURE, REGLES_MALLA };
