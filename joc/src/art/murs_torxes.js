/**
 * R23.3 · MURS AMB VOLUM I TORXES QUE IL·LUMINEN LA RAJOLA (CAIXA, 30/10/2026)
 * ---------------------------------------------------------------------------
 * Ordre de CLAUDE (R23, punt 3): «murs de pedra amb volum, cantons i torxes que
 * il·luminen la rajola». DECISIONS 30/10 11:20: **CAIXA fa les textures, IAGUS la
 * geometria** (com amb les rajoles).
 *
 * Ací està la part pintada, tota en canvas, sense cap imatge extern:
 *
 *   crearCarreu()        carreu de pedra amb juntes, bisell i cantons escantellats (3 variants)
 *   crearCarreuRelleu()  mapa d'alçada per al `bumpMap` (blanc = pedra, negre = junta)
 *   crearFlama()         atles 2×2 de quatre vinyetes de flama (256² cadascuna, amb alfa)
 *   crearBrillantor()    halo càlid per als plans de llum
 *   crearCera()          cera d'espelma regalimada (per a la torxa i les espelmes)
 *
 * I un hook perquè el motor ho aplique amb una crida: `aplicarMursTorxes()`.
 *
 * Regla de la casa (O4): res de quantitzar ni de posteritzar. El color saturat
 * queda per al foc (que sí que és foc) i per als ulls; la pedra es pinta com és.
 */

/** Versió d'esta entrega. */
export const VERSIO_MURS = '23.3.1';

const MIDES = 1024;
const TAU = Math.PI * 2;

/* ─────────────────────────── utilitats ─────────────────────────── */

function rng(llavor) {
  let s = (llavor >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function llenç(mida) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas');
  c.width = c.height = mida;
  return c;
}

function mescla(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

/** Ombra suau: una taca radial amb alfa. */
function taca(ctx, x, y, r, color, alfa) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.replace('ALFA', alfa.toFixed(3)));
  g.addColorStop(1, color.replace('ALFA', '0'));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

/** Gra fi de pintura (no soroll d'ordinador: taques de 1-2 px). */
function gra(ctx, ample, alt, llavor, força = 7) {
  const r = rng(llavor + 991);
  const dades = ctx.getImageData(0, 0, ample, alt);
  const d = dades.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * força;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(dades, 0, 0);
}

/* ─────────────────────────── el carreu ─────────────────────────── */

/**
 * Les tres pedres de la casa. Totes tres són pedra de veritat: la calcària daurada
 * dels murs de dalt, la grisa del subsòl i la rogenca de la vora del Túria.
 */
export const VARIANTS_MUR = Object.freeze([
  Object.freeze({
    nom: 'carreu calcari', base: '#9b8a6b', clar: '#b6a582', fosc: '#6f6046',
    morter: '#7a7058', nota: 'el dels murs de la casa de dalt, daurat i amb fòssils',
  }),
  Object.freeze({
    nom: 'carreu gris', base: '#8a8490', clar: '#a7a1ad', fosc: '#5f5966',
    morter: '#6e6875', nota: 'el del subsòl, gris calent amb vetes de quars',
  }),
  Object.freeze({
    nom: 'carreu rogenc', base: '#8f6f5c', clar: '#ab8871', fosc: '#63483c',
    morter: '#75594a', nota: 'el de la vora del riu, rogenc i desgastat pel pas',
  }),
]);

/**
 * Pinta un mur de carreu. Cada fila va desplaçada, cada bloc té el seu to i els
 * cantons estan escantellats: si no, pareix un enrajolat de bany.
 *
 * @param {number|string} [variant=0] 0/1/2 o el nom de `VARIANTS_MUR`.
 * @param {{mida?: number, blocs?: number, files?: number, llavor?: number}} [opcions]
 * @returns {HTMLCanvasElement|null}
 */
export function crearCarreu(variant = 0, { mida = MIDES, blocs = 3, files = 4, llavor = 1 } = {}) {
  const V = typeof variant === 'string'
    ? VARIANTS_MUR.find((v, i) => v.nom.includes(variant) || i === 0)
    : VARIANTS_MUR[variant % VARIANTS_MUR.length];
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + 101);
  const ample = mida / blocs;
  const alt = mida / files;
  const junt = Math.max(6, Math.round(mida / 105));

  // 1 · morter de fons, amb taques
  ctx.fillStyle = V.morter;
  ctx.fillRect(0, 0, mida, mida);
  for (let i = 0; i < 160; i++) {
    taca(ctx, r() * mida, r() * mida, 20 + r() * 70, 'rgba(0,0,0,ALFA)', 0.03 + r() * 0.05);
  }

  const blocsDibuixats = [];
  for (let f = 0; f < files; f++) {
    const desplac = f % 2 ? ample * 0.5 : 0;
    for (let i = -1; i <= blocs; i++) {
      const x0 = i * ample + desplac;
      const y0 = f * alt;
      const a = ample - junt - r() * junt * 0.5;
      const h = alt - junt - r() * junt * 0.5;
      const x = x0 + junt * 0.5;
      const y = y0 + junt * 0.5;
      blocsDibuixats.push({ x, y, a, h, f, i });
    }
  }

  // 2 · cada bloc: pedra, cantons escantellats i bisell
  for (const b of blocsDibuixats) {
    const toG = (r() - 0.5) * 0.30;
    const color = toG >= 0 ? mescla(V.base, V.clar, toG * 1.4) : mescla(V.base, V.fosc, -toG * 1.3);

    // contorn amb cantons tallats (polígon de 8-12 punts)
    const punts = [];
    const n = 5;
    const mella = junt * (0.6 + r() * 1.6);
    const cantó = (cx, cy, dx, dy) => {
      if (r() < 0.55) { punts.push([cx + dx, cy + dy * 1.0]); }
      else { punts.push([cx + dx * 0.5, cy + dy]); punts.push([cx + dx, cy + dy * 0.5]); }
    };
    cantó(b.x, b.y, mella, mella);
    cantó(b.x + b.a, b.y, -mella, mella);
    cantó(b.x + b.a, b.y + b.h, -mella, -mella);
    cantó(b.x, b.y + b.h, mella, -mella);
    void n;

    ctx.beginPath();
    punts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // vetes i taques del bloc
    ctx.save();
    ctx.clip();
    for (let k = 0; k < 7; k++) {
      taca(ctx, b.x + r() * b.a, b.y + r() * b.h, 12 + r() * b.a * 0.35,
        r() < 0.5 ? 'rgba(255,255,255,ALFA)' : 'rgba(0,0,0,ALFA)', 0.025 + r() * 0.05);
    }
    // una veta clara creuada, com el quars
    if (r() < 0.55) {
      ctx.strokeStyle = mescla(V.clar, '#ffffff', 0.25);
      ctx.globalAlpha = 0.16 + r() * 0.16;
      ctx.lineWidth = 1.5 + r() * 2.5;
      ctx.beginPath();
      const yv = b.y + b.h * (0.2 + r() * 0.6);
      ctx.moveTo(b.x - 4, yv);
      ctx.bezierCurveTo(b.x + b.a * 0.3, yv - b.h * 0.18, b.x + b.a * 0.7, yv + b.h * 0.14, b.x + b.a + 4, yv - b.h * 0.05);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // bisell: clar a dalt i a l'esquerra, fosc a baix i a la dreta
    const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    g.addColorStop(0, 'rgba(255,255,255,0.22)');
    g.addColorStop(0.14, 'rgba(255,255,255,0.04)');
    g.addColorStop(0.80, 'rgba(0,0,0,0.05)');
    g.addColorStop(1, 'rgba(0,0,0,0.30)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y, b.a, b.h);
    const g2 = ctx.createLinearGradient(b.x, b.y, b.x + b.a, b.y);
    g2.addColorStop(0, 'rgba(255,255,255,0.10)');
    g2.addColorStop(0.10, 'rgba(255,255,255,0)');
    g2.addColorStop(0.88, 'rgba(0,0,0,0.04)');
    g2.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = g2;
    ctx.fillRect(b.x, b.y, b.a, b.h);
    // un pèl d'esquerda de tant en tant
    if (r() < 0.18) {
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let px = b.x + r() * b.a; let py = b.y;
      ctx.moveTo(px, py);
      for (let k = 1; k < 5; k++) { px += (r() - 0.5) * 14; py += b.h / 5; ctx.lineTo(px, py); }
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3 · brutícia: taques allargades i suaus (si són rectangles, pareixen segells)
  for (let i = 0; i < 16; i++) {
    const x = r() * mida;
    const y = r() * mida;
    const ampleT = 26 + r() * 70;
    const altT = 60 + r() * 240;
    ctx.save();
    ctx.translate(x, y + altT * 0.5);
    ctx.scale(1, altT / ampleT);
    taca(ctx, 0, 0, ampleT, 'rgba(20,16,10,ALFA)', 0.05 + r() * 0.06);
    ctx.restore();
  }
  // 3b · cantons menjats: xicotets talls foscos a la vora dels blocs
  for (let i = 0; i < 34; i++) {
    const b = blocsDibuixats[Math.floor(r() * blocsDibuixats.length)];
    if (!b) continue;
    const costat = Math.floor(r() * 4);
    const x = costat === 0 ? b.x + r() * b.a : costat === 1 ? b.x + b.a : costat === 2 ? b.x + r() * b.a : b.x;
    const y = costat === 0 ? b.y : costat === 1 ? b.y + r() * b.h : costat === 2 ? b.y + b.h : b.y + r() * b.h;
    taca(ctx, x, y, 3 + r() * 9, 'rgba(0,0,0,ALFA)', 0.10 + r() * 0.16);
  }
  for (let i = 0; i < 12; i++) {
    taca(ctx, r() * mida, r() * mida, 30 + r() * 80, 'rgba(78,88,58,ALFA)', 0.05 + r() * 0.07);
  }

  gra(ctx, mida, mida, llavor + 17, 9);
  return c;
}

/**
 * Mapa d'alçada del carreu per a `bumpMap`: pedra clara (alta), junta fosca (baixa),
 * bisell als cantons. Es llig en escala de grisos.
 * @param {number|string} [variant=0]
 * @param {{mida?: number, blocs?: number, files?: number, llavor?: number}} [opcions]
 * @returns {HTMLCanvasElement|null}
 */
export function crearCarreuRelleu(variant = 0, { mida = MIDES, blocs = 3, files = 4, llavor = 1 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  void variant;
  const ctx = c.getContext('2d');
  const r = rng(llavor + 707);
  const ample = mida / blocs;
  const alt = mida / files;
  const junt = Math.max(6, Math.round(mida / 105));

  ctx.fillStyle = '#262626';        // junta: baixa
  ctx.fillRect(0, 0, mida, mida);

  for (let f = 0; f < files; f++) {
    const desplac = f % 2 ? ample * 0.5 : 0;
    for (let i = -1; i <= blocs; i++) {
      const x = i * ample + desplac + junt * 0.5;
      const y = f * alt + junt * 0.5;
      const a = ample - junt - r() * junt * 0.5;
      const h = alt - junt - r() * junt * 0.5;
      const base = 195 + Math.round((r() - 0.5) * 26);
      ctx.fillStyle = `rgb(${base},${base},${base})`;
      ctx.beginPath();
      ctx.moveTo(x + junt * 0.6, y);
      ctx.lineTo(x + a - junt * 0.6, y);
      ctx.lineTo(x + a, y + junt * 0.6);
      ctx.lineTo(x + a, y + h - junt * 0.6);
      ctx.lineTo(x + a - junt * 0.6, y + h);
      ctx.lineTo(x + junt * 0.6, y + h);
      ctx.lineTo(x, y + h - junt * 0.6);
      ctx.lineTo(x, y + junt * 0.6);
      ctx.closePath();
      ctx.fill();
      // bisell: més alt a la vora de dalt
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.10, 'rgba(255,255,255,0)');
      g.addColorStop(0.90, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, a, h);
    }
  }
  // pors i bonys de la pedra
  for (let i = 0; i < 240; i++) {
    const x = r() * mida; const y = r() * mida; const rad = 2 + r() * 10;
    const clar = r() < 0.5;
    taca(ctx, x, y, rad, clar ? 'rgba(255,255,255,ALFA)' : 'rgba(0,0,0,ALFA)', 0.20 + r() * 0.25);
  }
  gra(ctx, mida, mida, llavor + 33, 12);
  return c;
}

/* ─────────────────────────── la flama ─────────────────────────── */

/**
 * Una vinyeta de flama dins del seu requadre: gota ampla a baix, tres o quatre
 * llengües a dalt, nucli blanc-groc i la vora roja que es desfà amb alfa.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x0 cantonada del requadre
 * @param {number} y0
 * @param {number} mida
 * @param {() => number} r
 * @param {number} fase 0..1 (per a moure les llengües)
 */
function pintarFlama(ctx, x0, y0, mida, r, fase) {
  const cx = x0 + mida / 2;
  const ampleBase = mida * (0.30 + 0.03 * Math.sin(fase * TAU));
  const altTotal = mida * 0.86;

  // 1 · la gota gran, amb una corba que s'estreta cap amunt
  ctx.save();
  ctx.beginPath();
  const passos = 48;
  for (let k = 0; k <= passos; k++) {
    const t = k / passos;                       // 0 baix → 1 dalt
    const y = y0 + mida * 0.94 - t * altTotal;
    const onada = Math.sin(t * 6.2 + fase * TAU) * 0.10 + Math.sin(t * 11 + fase * 3.1) * 0.05;
    const ample = ampleBase * Math.pow(1 - t, 0.55) * (1 + onada);
    const x = cx + ample;
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let k = passos; k >= 0; k--) {
    const t = k / passos;
    const y = y0 + mida * 0.94 - t * altTotal;
    const onada = Math.sin(t * 6.2 + fase * TAU + 1.7) * 0.10;
    const ample = ampleBase * Math.pow(1 - t, 0.55) * (1 - onada);
    ctx.lineTo(cx - ample, y);
  }
  ctx.closePath();
  ctx.clip();

  // 2 · el calor: nucli blanc, mig taronja, punta roja
  const g = ctx.createRadialGradient(cx, y0 + mida * 0.80, mida * 0.02, cx, y0 + mida * 0.62, mida * 0.46);
  g.addColorStop(0.00, 'rgba(255,252,232,1)');
  g.addColorStop(0.16, 'rgba(255,236,168,1)');
  g.addColorStop(0.38, 'rgba(255,178,74,0.98)');
  g.addColorStop(0.62, 'rgba(238,116,32,0.92)');
  g.addColorStop(0.84, 'rgba(190,56,22,0.72)');
  g.addColorStop(1.00, 'rgba(120,26,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, mida, mida);

  // 3 · llengües: dos o tres talls clars que pugen
  for (let k = 0; k < 3; k++) {
    const bx = cx + (r() - 0.5) * ampleBase * 1.2;
    const alt = mida * (0.30 + r() * 0.34);
    const ample2 = mida * (0.035 + r() * 0.05);
    const g2 = ctx.createLinearGradient(bx, y0 + mida * 0.86, bx, y0 + mida * 0.86 - alt);
    g2.addColorStop(0, 'rgba(255,244,200,0.85)');
    g2.addColorStop(0.6, 'rgba(255,186,92,0.42)');
    g2.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.moveTo(bx - ample2, y0 + mida * 0.88);
    ctx.quadraticCurveTo(bx - ample2 * 0.2, y0 + mida * 0.88 - alt * 0.7, bx, y0 + mida * 0.88 - alt);
    ctx.quadraticCurveTo(bx + ample2 * 0.2, y0 + mida * 0.88 - alt * 0.7, bx + ample2, y0 + mida * 0.88);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 4 · espurnes que se'n van
  for (let k = 0; k < 10; k++) {
    const ex = cx + (r() - 0.5) * mida * 0.34;
    const ey = y0 + mida * (0.18 + r() * 0.45);
    const rad = mida * (0.004 + r() * 0.010);
    ctx.fillStyle = `rgba(255,${170 + Math.round(r() * 60)},${60 + Math.round(r() * 60)},${0.25 + r() * 0.5})`;
    ctx.beginPath(); ctx.arc(ex, ey, rad, 0, TAU); ctx.fill();
  }

  // 5 · fum xicotet a la punta
  for (let k = 0; k < 5; k++) {
    taca(ctx, cx + (r() - 0.5) * mida * 0.16, y0 + mida * (0.06 + r() * 0.14),
      mida * (0.03 + r() * 0.05), 'rgba(40,30,40,ALFA)', 0.10 + r() * 0.10);
  }
}

/**
 * Atles de flama: **2×2 vinyetes** de 256² (o de `mida` cada una) amb alfa, per a
 * animar el foc sense gastar textures. El motor ja té una flama de 64² en codi;
 * esta és la versió gran, pintada a mà, per al pla de davant.
 *
 * @param {{mida?: number, llavor?: number}} [opcions]
 * @returns {{canvas: HTMLCanvasElement, vinyetes: number, quadres: number[][], mida: number}|null}
 */
export function crearFlama({ mida = 256, llavor = 7 } = {}) {
  const c = llenç(mida * 2);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + 404);
  const quadres = [];
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const fase = (j * 2 + i) / 4;
      pintarFlama(ctx, i * mida, j * mida, mida, rng(llavor + 91 + j * 2 + i), fase);
      quadres.push([i * 0.5, 1 - (j + 1) * 0.5, 0.5, 0.5]);   // u0, v0, ample, alt (UV de Three)
    }
  }
  return { canvas: c, vinyetes: 4, quadres, mida };
}

/**
 * Halo càlid per a un pla de llum (additiu): blanc al centre, taronja i alfa u enfora.
 * @param {{mida?: number, llavor?: number}} [opcions]
 * @returns {HTMLCanvasElement|null}
 */
export function crearBrillantor({ mida = 256, llavor = 3 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + 55);
  ctx.clearRect(0, 0, mida, mida);
  const g = ctx.createRadialGradient(mida / 2, mida / 2, 0, mida / 2, mida / 2, mida / 2);
  g.addColorStop(0.00, 'rgba(255,248,224,0.95)');
  g.addColorStop(0.18, 'rgba(255,206,120,0.62)');
  g.addColorStop(0.45, 'rgba(235,132,48,0.26)');
  g.addColorStop(0.72, 'rgba(180,70,24,0.09)');
  g.addColorStop(1.00, 'rgba(120,30,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, mida, mida);
  // una mica de gra fi perquè no semble un degradat digital
  for (let i = 0; i < 90; i++) {
    taca(ctx, r() * mida, r() * mida, 6 + r() * 22, 'rgba(255,220,160,ALFA)', 0.03 + r() * 0.05);
  }
  return c;
}

/* ─────────────────────────── la cera ─────────────────────────── */

/**
 * Cera d'espelma: gotes que baixen, bassal a baix, brillantor al costat esquerre de
 * cada regalim. Per a la torxa (el braserol sempre degota) i per a les espelmes.
 * @param {{mida?: number, llavor?: number}} [opcions]
 * @returns {HTMLCanvasElement|null}
 */
export function crearCera({ mida = 512, llavor = 5 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + 808);

  ctx.fillStyle = '#e6dac0';
  ctx.fillRect(0, 0, mida, mida);
  for (let i = 0; i < 90; i++) {
    taca(ctx, r() * mida, r() * mida, 20 + r() * 90, 'rgba(255,250,235,ALFA)', 0.05 + r() * 0.10);
    taca(ctx, r() * mida, r() * mida, 14 + r() * 60, 'rgba(120,100,70,ALFA)', 0.03 + r() * 0.05);
  }

  // regalims: 14 gotes de mides distintes, de dalt cap avall
  for (let i = 0; i < 14; i++) {
    const x = r() * mida;
    const ample = mida * (0.012 + r() * 0.035);
    const llarg = mida * (0.20 + r() * 0.66);
    const g = ctx.createLinearGradient(x - ample, 0, x + ample, 0);
    g.addColorStop(0, 'rgba(255,252,240,0.85)');
    g.addColorStop(0.35, 'rgba(228,214,186,1)');
    g.addColorStop(1, 'rgba(196,180,150,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - ample, 0);
    ctx.lineTo(x + ample, 0);
    ctx.bezierCurveTo(x + ample * 1.05, llarg * 0.75, x + ample * 1.6, llarg * 0.94, x, llarg);
    ctx.bezierCurveTo(x - ample * 1.6, llarg * 0.94, x - ample * 1.05, llarg * 0.75, x - ample, 0);
    ctx.closePath();
    ctx.fill();
    // gota de la punta
    ctx.beginPath();
    ctx.ellipse(x, llarg, ample * 1.15, ample * 1.5, 0, 0, TAU);
    ctx.fillStyle = 'rgba(224,208,178,0.98)';
    ctx.fill();
    // brillantor de la vora esquerra
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1, ample * 0.28);
    ctx.beginPath();
    ctx.moveTo(x - ample * 0.55, 0);
    ctx.bezierCurveTo(x - ample * 0.6, llarg * 0.6, x - ample * 0.9, llarg * 0.9, x - ample * 0.15, llarg * 0.98);
    ctx.stroke();
  }

  // bassal de cera a la part de baix (la que es veu a la vora del braserol)
  const gb = ctx.createLinearGradient(0, mida * 0.78, 0, mida);
  gb.addColorStop(0, 'rgba(226,212,182,0)');
  gb.addColorStop(0.35, 'rgba(232,219,190,0.85)');
  gb.addColorStop(1, 'rgba(240,228,200,1)');
  ctx.fillStyle = gb;
  ctx.beginPath();
  ctx.moveTo(0, mida);
  for (let x = 0; x <= mida; x += 16) {
    const y = mida * (0.90 + Math.sin(x * 0.021 + llavor) * 0.03 + r() * 0.02);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(mida, mida);
  ctx.closePath();
  ctx.fill();

  gra(ctx, mida, mida, llavor + 12, 6);
  return c;
}

/* ─────────────────────────── el hook ─────────────────────────── */

/**
 * Regles «per malla» (el joc fa cada cosa un Mesh fusionat o instanciat).
 * L'orde importa: el foc i la cera primer, el mur després.
 */
/**
 * El que no es toca mai: la Barraca perduda (R23.6) té els seus propis materials pintats
 * i el seu mur es diu «barraca_murs»; si el regex de pedra hi entra, la casa blanca es
 * torna un castell. Vist en la prova d'integració de R23 (30/10 13:10).
 */
export const EXCLOSOS = /barraca/i;

export const REGLES = Object.freeze([
  Object.freeze({ clau: 'flama', patro: /flama|torxa_foc|foc(?!_ombra)/i }),
  Object.freeze({ clau: 'cera', patro: /cera|espelma|braserol|torxa_(pal|ferro)/i }),
  Object.freeze({ clau: 'mur', patro: /mur|paret|carreu|bloc|pedra_(mur|paret)/i }),
]);

/**
 * Aplica les textures pintades a una escena.
 *
 * @param {import('three').Object3D} escena
 * @param {typeof import('three')} THREE
 * @param {{repeticions?: number, variant?: number, bumps?: number, perMalla?: boolean, regles?: ReadonlyArray<{clau:string,patro:RegExp}>}} [opcions]
 * @returns {{canviats: number, noms: string[], perMalla: Array<{nom:string,clau:string}>}}
 */
export function aplicarMursTorxes(escena, THREE, {
  repeticions = 2, variant = 0, bumps = 0.05, perMalla = true, regles = REGLES,
} = {}) {
  const out = { canviats: 0, noms: [], perMalla: [] };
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

  const vestir = (mat, clau) => {
    if (!mat || mat.userData?.r23Mur) return false;
    if (clau === 'mur') {
      const alb = cache.get('mur' + variant)?.image ?? crearCarreu(variant, { mida: 512 });
      const relleu = cache.get('mur_relleu' + variant)?.image ?? crearCarreuRelleu(variant, { mida: 512 });
      if (!alb || !relleu) return false;
      mat.map = tex('mur' + variant, alb, true);
      mat.bumpMap = tex('mur_relleu' + variant, relleu, false);
      mat.normalMap = null;
      mat.bumpScale = bumps;
      mat.roughness = 0.82;
      mat.metalness = 0.02;
    } else if (clau === 'cera') {
      const alb = crearCera();
      if (!alb) return false;
      mat.map = tex('cera', alb, true);
      mat.roughness = 0.42;
      mat.metalness = 0;
    } else if (clau === 'flama') {
      const f = crearFlama();
      if (!f) return false;
      const t = tex('flama', f.canvas, true);
      t.repeat.set(0.5, 0.5);                     // una vinyeta de l'atles 2×2
      mat.map = t;
      if ('emissive' in mat) { mat.emissive?.setHex?.(0xff9a3c); mat.emissiveIntensity = 1.6; }
      if ('transparent' in mat) { mat.transparent = true; mat.alphaTest = 0.12; }
      mat.userData = { ...(mat.userData ?? {}), r23FlamaQuadres: f.quadres };
    } else return false;
    mat.color?.setHex?.(0xffffff);
    mat.userData = { ...(mat.userData ?? {}), r23Mur: clau };
    mat.needsUpdate = true;
    if (!out.noms.includes(clau)) out.noms.push(clau);
    out.canviats++;
    return true;
  };

  escena.traverse((obj) => {
    if (!obj.isMesh && !obj.isSprite) return;
    if (obj.userData?.r23Mur) return;          // ja vestida en una passada anterior
    const mat = obj.material;
    if (!mat || Array.isArray(mat)) return;
    if (!perMalla) return;
    const pistes = [obj.name, obj.userData?.moble, obj.parent?.name, mat.name]
      .filter((x) => typeof x === 'string' && x.length > 0).join(' ');
    if (!pistes) return;
    if (EXCLOSOS.test(pistes)) return;         // la Barraca i tot el seu grup, fora
    const regla = regles.find((rg) => rg.patro.test(pistes));
    if (!regla) return;
    const clon = mat.clone();
    clon.userData = { ...(clon.userData ?? {}) };
    if (!vestir(clon, regla.clau)) { clon.dispose?.(); return; }
    obj.material = clon;
    obj.userData = { ...(obj.userData ?? {}), r23Mur: regla.clau };
    out.perMalla.push({ nom: pistes.trim(), clau: regla.clau });
  });
  return out;
}

/** Mesura real de les textures (per a la prova i per a la fitxa). */
export function amidarTextures() {
  const files = [];
  const afegir = (nom, canvas, extra = '') => {
    if (!canvas) { files.push({ nom, ample: 0, alt: 0, extra: 'no canvas' }); return; }
    files.push({ nom, ample: canvas.width, alt: canvas.height, extra });
  };
  for (let v = 0; v < VARIANTS_MUR.length; v++) {
    const c = crearCarreu(v, { llavor: v + 1 });
    afegir('carreu_' + v, c, VARIANTS_MUR[v].nom);
  }
  afegir('carreu_relleu', crearCarreuRelleu(0));
  const f = crearFlama();
  afegir('flama_atles', f?.canvas, f ? f.vinyetes + ' vinyetes' : '');
  afegir('brillantor', crearBrillantor());
  afegir('cera', crearCera());
  return files;
}

export const LLISTA_VARIANTS = Object.freeze(VARIANTS_MUR.map((v) => v.nom));
export default {
  crearCarreu, crearCarreuRelleu, crearFlama, crearBrillantor, crearCera,
  aplicarMursTorxes, amidarTextures, VARIANTS_MUR, REGLES, EXCLOSOS, VERSIO_MURS,
};
