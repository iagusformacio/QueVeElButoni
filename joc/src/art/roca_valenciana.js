import { pintarTerreny } from './rajoles_valencianes.js';
/**
 * R23.2 · La roca de fora de les sales (joc/src/art/roca_valenciana.js) — art.roca_2026
 * CAIXA · contracte 1.1.0 · versió 23.2.2 (pedra de veritat, no confeti; la Barraca fora)
 *
 * Fora de les sales no hi ha res pla: hi ha pedra. Tres roques valencianes pintades a mà
 * (calcària daurada de l'Horta, grisa amb vetes de quars, rogenca ferrosa), la terra batuda
 * del voltant, i el relleu de cada una per al bumpMap. Res quantitzat: 1024² i gra fi.
 *
 *   import { aplicarRoca } from '../art/roca_valenciana.js';
 *   const fet = aplicarRoca(escena, THREE, { repeticions: 2 });
 *   // → { canviats: 4, variants: [0,1,2], noms: ['roca_est', ...] }
 *
 * La geometria (parets de roca, vores, sòcol de 0,25 u) és d'IAGUS. Ací només es pinta.
 */

import * as THREE from 'three';

export const VERSIO_ROCA = '23.2.2';

/** Les tres pedres. `base` és el to mig; la resta ix de pintar damunt. */
export const VARIANTS = Object.freeze([
  Object.freeze({
    nom: 'calcària',
    base: 0xa2957a,
    clar: 0xcdc0a2,
    fosc: 0x5f5544,
    veta: 0xb9a887,
    lio: 0x6f7a4a,          // líquens
    ferro: 0x8a6a44,        // regalims de ferro
  }),
  Object.freeze({
    nom: 'grisa',
    base: 0x8b8a90,
    clar: 0xb8b7bd,
    fosc: 0x4a4952,
    veta: 0xd6d5da,         // vetes de quars: més clares que la pedra
    lio: 0x5f6a52,
    ferro: 0x7a6450,
  }),
  Object.freeze({
    nom: 'rogenca',
    base: 0x9a6a52,
    clar: 0xc0937a,
    fosc: 0x53342a,
    veta: 0xb8815f,
    lio: 0x6d7444,
    ferro: 0x6f3f2c,
  }),
]);

export const MIDES = Object.freeze({ roca: 1024, relleu: 512, terra: 1024 });

/* ─────────────────────────── helpers de pintura ─────────────────────────── */

function rng(llavor) {
  let a = (llavor >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = (n) => `#${(n >>> 0).toString(16).padStart(6, '0')}`;

/** Dibuixa una forma nou voltes desplaçada, perquè la textura vaja i vinga sense costura. */
function repetible(mida, x, y, radi, dibuixa) {
  for (const dx of [-mida, 0, mida]) {
    for (const dy of [-mida, 0, mida]) {
      if (dx !== 0 && Math.abs(x + dx - mida / 2) > mida / 2 + radi) continue;
      if (dy !== 0 && Math.abs(y + dy - mida / 2) > mida / 2 + radi) continue;
      dibuixa(x + dx, y + dy);
    }
  }
}

/**
 * Una pedra irregular de veritat: un polígon de 5 a 7 costats desiguals, amb el clar a dalt
 * i el fosc a baix. Les rodonetes perfectes pareixen confeti, i el confeti no és pedra.
 */
function poligon(ctx, x, y, rx, ry, rot, costats, r, clar, fosc, alfa) {
  const punts = [];
  for (let i = 0; i < costats; i++) {
    const a = rot + (i / costats) * Math.PI * 2;
    const j = 0.66 + r() * 0.52;
    punts.push([Math.cos(a) * rx * j, Math.sin(a) * ry * j]);
  }
  ctx.beginPath();
  ctx.moveTo(x + punts[0][0], y + punts[0][1]);
  for (let i = 1; i < punts.length; i++) ctx.lineTo(x + punts[i][0], y + punts[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
  g.addColorStop(0, clar);
  g.addColorStop(0.55, `rgba(0,0,0,${alfa * 0.35})`);
  g.addColorStop(1, fosc);
  ctx.fillStyle = g;
  ctx.fill();
}

function llenç(mida) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = mida;
  return c;
}

/** Gra fi, com una pedra de veritat: sense això tot pareix plàstic. */
function gra(ctx, mida, força, llavor) {
  const r = rng(llavor);
  const im = ctx.getImageData(0, 0, mida, mida);
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * força * 255;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.98));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.94));
  }
  ctx.putImageData(im, 0, 0);
}

/* ─────────────────────────── la roca ─────────────────────────── */

/**
 * Una pedra: estrats, esquerdes, còdols, líquens i ferro.
 * @param {number} variant 0 calcària · 1 grisa · 2 rogenca
 * @returns {HTMLCanvasElement|null}
 */
export function crearRoca(variant = 0, { mida = MIDES.roca, llavor = 1 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const v = VARIANTS[((variant % VARIANTS.length) + VARIANTS.length) % VARIANTS.length];
  const ctx = c.getContext('2d');
  const r = rng(llavor + variant * 977);

  ctx.fillStyle = hex(v.base);
  ctx.fillRect(0, 0, mida, mida);

  // 1 · estrats: bandes ondulades, com un tall de pedra sedimentària
  const estrats = 15;
  for (let i = 0; i < estrats; i++) {
    const y0 = (i / estrats) * mida + (r() - 0.5) * (mida / estrats) * 0.8;
    const alt = (mida / estrats) * (0.5 + r() * 0.9);
    const to = r();
    ctx.globalAlpha = 0.16 + r() * 0.2;
    ctx.fillStyle = to > 0.55 ? hex(v.clar) : to > 0.22 ? hex(v.base) : hex(v.fosc);
    ctx.beginPath();
    ctx.moveTo(-8, y0);
    const ones = 4 + Math.floor(r() * 3);
    for (let k = 1; k <= ones; k++) {
      const x = (k / ones) * mida;
      const y = y0 + (r() - 0.5) * alt * 0.9;
      ctx.quadraticCurveTo(x - mida / ones / 2, y0 + (r() - 0.5) * alt, x, y);
    }
    ctx.lineTo(mida + 8, y0 + alt);
    ctx.lineTo(-8, y0 + alt);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 2 · vetes i regalims
  for (let i = 0; i < 9; i++) {
    const x = r() * mida;
    const y = r() * mida;
    const llarg = 90 + r() * 320;
    const ample = 2 + r() * 9;
    ctx.strokeStyle = `rgba(${v.ferro >> 16 & 255},${v.ferro >> 8 & 255},${v.ferro & 255},${0.10 + r() * 0.16})`;
    ctx.lineWidth = ample;
    ctx.lineJoin = 'round';
    const camí = (dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(x + dx, y + dy);
      ctx.bezierCurveTo(
        x + dx + (r() - 0.5) * 90, y + dy + llarg * 0.3,
        x + dx + (r() - 0.5) * 90, y + dy + llarg * 0.7,
        x + dx + (r() - 0.5) * 40, y + dy + llarg,
      );
      ctx.stroke();
    };
    repetible(mida, x, y, llarg, (dx, dy) => camí(dx - x, dy - y));
  }

  // 3 · esquerdes: cor fosc, vora clara (així pareixen relleu encara en 2D)
  const esquerdes = 11;
  for (let i = 0; i < esquerdes; i++) {
    const x0 = r() * mida;
    const y0 = r() * mida;
    const punts = [];
    let x = x0;
    let y = y0;
    const n = 4 + Math.floor(r() * 5);
    for (let k = 0; k < n; k++) {
      x += (r() - 0.5) * 90;
      y += (r() - 0.5) * 90;
      punts.push([x, y]);
    }
    repetible(mida, x0, y0, 300, (dx, dy) => {
      const ox = dx - x0;
      const oy = dy - y0;
      // vora clara (la llum pega a la vora de l'esquerda) i cor fosc que s'aprima
      for (let k = 0; k < punts.length - 1; k++) {
        const [ax, ay] = punts[k];
        const [bx, by] = punts[k + 1];
        const t = 1 - k / punts.length;
        ctx.beginPath();
        ctx.moveTo(ax + ox, ay + oy);
        ctx.lineTo(bx + ox, by + oy);
        ctx.strokeStyle = `rgba(255,255,255,${0.10 * t})`;
        ctx.lineWidth = 1.4 + 4 * t;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax + ox, ay + oy);
        ctx.lineTo(bx + ox, by + oy);
        ctx.strokeStyle = `rgba(${v.fosc >> 16 & 255},${v.fosc >> 8 & 255},${v.fosc & 255},${0.30 + 0.32 * t})`;
        ctx.lineWidth = 0.7 + 1.5 * t;
        ctx.stroke();
        // rama curta
        if (t > 0.35 && r() > 0.55) {
          const [cx, cy] = [bx + (r() - 0.5) * 70, by + (r() - 0.5) * 70];
          ctx.beginPath();
          ctx.moveTo(bx + ox, by + oy);
          ctx.lineTo(cx + ox, cy + oy);
          ctx.strokeStyle = `rgba(${v.fosc >> 16 & 255},${v.fosc >> 8 & 255},${v.fosc & 255},0.34)`;
          ctx.lineWidth = 0.7 + t;
          ctx.stroke();
        }
      }
    });
  }

  // 4 · pedres encaixades: polígons desiguals, de 3 a 26 px, sense confeti
  for (let i = 0; i < 170; i++) {
    const x = r() * mida;
    const y = r() * mida;
    const rx = 3 + Math.pow(r(), 1.7) * 23;
    const ry = rx * (0.45 + r() * 0.75);
    const rot = r() * Math.PI;
    const costats = 5 + Math.floor(r() * 3);
    const clar = r() > 0.46;
    const alfa = 0.16 + r() * 0.20;
    const clarCss = `rgba(${v.clar >> 16 & 255},${v.clar >> 8 & 255},${v.clar & 255},${alfa})`;
    const foscCss = `rgba(${v.fosc >> 16 & 255},${v.fosc >> 8 & 255},${v.fosc & 255},${alfa * 1.25})`;
    const llavor = r() * 1000;
    repetible(mida, x, y, rx, (dx, dy) => {
      // el mateix polígon en les dos voltes (una llavor per pedra): si no, es voria la costura
      const rr = (() => { let a = llavor; return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; }; })();
      poligon(ctx, dx, dy, rx, ry, rot, costats, rr,
        clar ? clarCss : foscCss, clar ? foscCss : clarCss, alfa);
    });
  }

  // 4b · facetes grans: la pedra es trenca en plans, no en taques
  for (let i = 0; i < 26; i++) {
    const x = r() * mida;
    const y = r() * mida;
    const rx = 70 + r() * 200;
    const ry = rx * (0.5 + r() * 0.9);
    const rot = r() * Math.PI;
    const clar = r() > 0.5;
    const alfa = 0.05 + r() * 0.07;
    const llavor = r() * 1000;
    repetible(mida, x, y, rx, (dx, dy) => {
      const rr = (() => { let a = llavor; return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; }; })();
      poligon(ctx, dx, dy, rx, ry, rot, 4 + Math.floor(rr() * 3), rr,
        clar ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)',
        clar ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)', alfa);
    });
  }

  // 5 · líquens i humitat (més a la roca daurada i rogenca que a la grisa)
  const lios = v.nom === 'grisa' ? 14 : 26;
  for (let i = 0; i < lios; i++) {
    const x = r() * mida;
    const y = r() * mida;
    const rad = 14 + r() * 70;
    repetible(mida, x, y, rad, (dx, dy) => {
      const g = ctx.createRadialGradient(dx, dy, 0, dx, dy, rad);
      g.addColorStop(0, `rgba(${v.lio >> 16 & 255},${v.lio >> 8 & 255},${v.lio & 255},${0.10 + r() * 0.12})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(dx, dy, rad, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 6 · ombres i llums grans: que la pedra tinga volum abans de la geometria
  for (let i = 0; i < 40; i++) {
    const x = r() * mida;
    const y = r() * mida;
    const rad = 40 + r() * 160;
    const clar = r() > 0.5;
    repetible(mida, x, y, rad, (dx, dy) => {
      const g = ctx.createRadialGradient(dx, dy, 0, dx, dy, rad);
      g.addColorStop(0, clar ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.075)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(dx, dy, rad, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  gra(ctx, mida, 0.075, llavor + 3);
  return c;
}

/**
 * El mapa d'alçada de la mateixa roca (gris): blanc el que està alt, negre les esquerdes.
 * @returns {HTMLCanvasElement|null}
 */
export function crearRocaRelleu(variant = 0, { mida = MIDES.relleu, llavor = 7 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + variant * 131);

  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, mida, mida);

  // els mateixos estrats, en relleu
  const estrats = 15;
  for (let i = 0; i < estrats; i++) {
    const y0 = (i / estrats) * mida + (r() - 0.5) * (mida / estrats) * 0.8;
    const alt = (mida / estrats) * (0.5 + r() * 0.9);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = r() > 0.5 ? '#b4b4b4' : '#5e5e5e';
    ctx.beginPath();
    ctx.moveTo(-8, y0);
    const ones = 4 + Math.floor(r() * 3);
    for (let k = 1; k <= ones; k++) {
      const x = (k / ones) * mida;
      ctx.quadraticCurveTo(x - mida / ones / 2, y0 + (r() - 0.5) * alt, x, y0 + (r() - 0.5) * alt * 0.9);
    }
    ctx.lineTo(mida + 8, y0 + alt);
    ctx.lineTo(-8, y0 + alt);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // les esquerdes, ben fosques (són el que fa que el bump es veja)
  for (let i = 0; i < 11; i++) {
    const x0 = r() * mida;
    const y0 = r() * mida;
    const punts = [];
    let x = x0;
    let y = y0;
    const n = 4 + Math.floor(r() * 5);
    for (let k = 0; k < n; k++) {
      x += (r() - 0.5) * 90;
      y += (r() - 0.5) * 90;
      punts.push([x, y]);
    }
    repetible(mida, x0, y0, 260, (dx, dy) => {
      const ox = dx - x0;
      const oy = dy - y0;
      ctx.beginPath();
      ctx.moveTo(x0 + ox, y0 + oy);
      for (const [px, py] of punts) ctx.lineTo(px + ox, py + oy);
      ctx.strokeStyle = 'rgba(20,20,20,0.85)';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(210,210,210,0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
  }

  // còdols en relleu: cim clar, vora fosca
  for (let i = 0; i < 120; i++) {
    const x = r() * mida;
    const y = r() * mida;
    const rx = 3 + r() * 15;
    const ry = rx * (0.5 + r() * 0.6);
    const rot = r() * Math.PI;
    repetible(mida, x, y, rx, (dx, dy) => {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rot);
      const g = ctx.createRadialGradient(-rx * 0.2, -ry * 0.2, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(240,240,240,0.55)');
      g.addColorStop(0.7, 'rgba(150,150,150,0.20)');
      g.addColorStop(1, 'rgba(0,0,0,0.20)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  gra(ctx, mida, 0.04, llavor + 5);
  return c;
}

/**
 * La terra batuda del voltant de les sales (més fosca que la roca, amb pedretes i arrels).
 * @returns {HTMLCanvasElement|null}
 */
export function crearTerra(variant = 0, { mida = MIDES.terra, llavor = 11 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + variant * 53);
  const bases = ['#3a2c20', '#332620', '#42301f'];
  ctx.fillStyle = bases[Math.min(variant, bases.length - 1)];
  ctx.fillRect(0, 0, mida, mida);

  // terrossos
  for (let i = 0; i < 260; i++) {
    const x = r() * mida;
    const y = r() * mida;
    const rad = 6 + r() * 46;
    const clar = r();
    repetible(mida, x, y, rad, (dx, dy) => {
      const g = ctx.createRadialGradient(dx, dy, 0, dx, dy, rad);
      g.addColorStop(0, clar > 0.5 ? 'rgba(96,74,52,0.30)' : 'rgba(18,12,9,0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(dx, dy, rad, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  // pedretes
  for (let i = 0; i < 90; i++) {
    const x = r() * mida;
    const y = r() * mida;
    const rx = 2 + r() * 8;
    repetible(mida, x, y, rx, (dx, dy) => {
      ctx.beginPath();
      ctx.ellipse(dx, dy, rx, rx * 0.7, r() * Math.PI, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${150 + r() * 40 | 0},${140 + r() * 30 | 0},${120 + r() * 30 | 0},${0.22 + r() * 0.24})`;
      ctx.fill();
    });
  }
  // arrels seques
  for (let i = 0; i < 16; i++) {
    const x0 = r() * mida;
    const y0 = r() * mida;
    const punts = [];
    let x = x0;
    let y = y0;
    for (let k = 0; k < 5; k++) {
      x += (r() - 0.5) * 120;
      y += (r() - 0.5) * 120;
      punts.push([x, y]);
    }
    repetible(mida, x0, y0, 260, (dx, dy) => {
      const ox = dx - x0;
      const oy = dy - y0;
      ctx.beginPath();
      ctx.moveTo(x0 + ox, y0 + oy);
      for (const [px, py] of punts) ctx.lineTo(px + ox, py + oy);
      ctx.strokeStyle = 'rgba(120,98,66,0.30)';
      ctx.lineWidth = 1 + r() * 1.6;
      ctx.stroke();
    });
  }
  gra(ctx, mida, 0.07, llavor + 9);
  return c;
}

/**
 * Les textures ja embolcallades, una per variant.
 * @returns {{roca: THREE.Texture[], relleu: THREE.Texture[], terra: THREE.Texture[]}}
 */
export function crearTextures({ mida = MIDES.roca, repeticions = 2 } = {}) {
  const embolcalla = (canvas, gris = false) => {
    if (!canvas) return null;
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeticions, repeticions);
    t.anisotropy = 4;
    if (!gris && 'colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const roca = [];
  const relleu = [];
  const terra = [];
  for (let i = 0; i < VARIANTS.length; i++) {
    roca.push(embolcalla(crearRoca(i, { mida: mida })));
    relleu.push(embolcalla(crearRocaRelleu(i, { mida: mida }), true));
    terra.push(embolcalla(crearTerra(i, { mida: mida })));
  }
  return { roca, relleu, terra };
}

/* ─────────────────────────── el hook ─────────────────────────── */

/** Què considera roca o terra el hook (per nom de malla o de material). */
// La Barraca perduda (R23.6) porta la seua pròpia terra i la seua pedra: si li pegàrem
// la roca de fora, la calç blanca del seu sòcol es tornaria cingle. Es queda fora del hook.
// Fractures periòdiques: els mateixos vèrtexs donen color i profunditat a cada llosa.
// Les files desplaçades i els cantells trencats eviten seguir la quadrícula del mapa.
function tallarLloses(canvas, variant, relleu) {
  if (!canvas) return null;
  const g = canvas.getContext('2d');
  const r = rng(731 + variant);
  const files = 8;
  const columnes = 5;
  const ample = canvas.width / columnes;
  const alt = canvas.height / files;
  const punts = Array.from({ length: files }, (_, j) =>
    Array.from({ length: columnes }, (_, i) => [
      (i + (j % 2) * 0.48 + (r() - 0.5) * 0.54) * ample,
      (j + (r() - 0.5) * 0.58) * alt,
    ]));
  function punt(i, j) {
    const [x, y] = punts[j % files][i % columnes];
    return [x + Math.floor(i / columnes) * canvas.width, y + Math.floor(j / files) * canvas.height];
  }
  g.save();
  g.lineJoin = 'round';
  for (let j = 0; j < files; j++) {
    for (let i = 0; i < columnes; i++) {
      const extrems = [punt(i, j), punt(i + 1, j), punt(i + 1, j + 1), punt(i, j + 1)];
      const to = r();
      for (const dx of [-canvas.width, 0, canvas.width]) {
        for (const dy of [-canvas.height, 0, canvas.height]) {
          const x = extrems[0][0] + dx;
          const y = extrems[0][1] + dy;
          if (x < -2 * ample || y < -2 * alt || x > canvas.width + ample || y > canvas.height + alt) continue;
          const pendent = g.createLinearGradient(x, y, x + ample * 0.19, y + alt);
          pendent.addColorStop(0, relleu ? '#eeeeee' : '#f8d7ac');
          pendent.addColorStop(1, relleu ? '#595959' : '#25182b');
          g.beginPath();
          for (const [px, py] of extrems) g.lineTo(px + dx, py + dy);
          g.closePath();
          g.globalAlpha = relleu ? 0.58 : 0.18 + to * 0.28;
          g.fillStyle = pendent;
          g.fill();
          g.globalAlpha = relleu ? 0.55 : 0.27;
          g.strokeStyle = relleu ? '#222222' : '#241624';
          g.lineWidth = alt * 0.055;
          g.stroke();
          g.beginPath();
          g.moveTo(x, y + alt * 0.05);
          g.lineTo(extrems[1][0] + dx, extrems[1][1] + dy + alt * 0.05);
          g.strokeStyle = relleu ? '#ffffff' : '#ffdcaa';
          g.lineWidth = alt * 0.042;
          g.stroke();
        }
      }
    }
  }
  g.restore();
  return canvas;
}

const texturesPerEscena = new WeakMap();
export const EXCLOSOS = /barraca/i;

export const REGLES = Object.freeze([
  Object.freeze({ clau: 'terra', patro: /terra|sòl_fora|sol_fora|fang|soroll/i }),
  Object.freeze({ clau: 'roca', patro: /roca|rock|pedra|vora|marge|talús|talus/i }),
]);

/**
 * Pinta la roca de fora de les sales. Alterna les tres pedres malla a malla (0, 1, 2, 0…),
 * així la paret no es repetix; la terra batuda va amb el seu to.
 *
 * @param {import('three').Object3D} escena
 * @param {typeof import('three')} THREE
 * @param {{mida?: number, repeticions?: number, bumpScale?: number, clonar?: boolean, regles?: ReadonlyArray}} [opcions]
 * @returns {{canviats: number, variants: number[], noms: string[], perMalla: Array<{nom:string,clau:string,variant:number}>}}
 */
export function aplicarRoca(escena, THREE, {
  mida = MIDES.roca, repeticions = 2, bumpScale = 0.068, clonar = true, regles = REGLES,
} = {}) {
  const out = { canviats: 0, variants: [], noms: [], perMalla: [] };
  if (!escena?.traverse || !THREE?.CanvasTexture) return out;

  const cache = texturesPerEscena.get(escena) ?? new Map();
  texturesPerEscena.set(escena, cache);
  const tex = (nom, crear, gris) => {
    const clau = `${nom}|${mida}|${repeticions}`;
    if (!cache.has(clau)) {
      const canvas = crear();
      if (!canvas) return null;
      const t = new THREE.CanvasTexture(canvas);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeticions, repeticions);
      t.anisotropy = 4;
      if (!gris && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      cache.set(clau, t);
    }
    return cache.get(clau);
  };

  let k = 0;
  escena.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.userData?.r23Roca) return;
    const mat = obj.material;
    if (!mat || Array.isArray(mat)) return;
    if (mat.userData?.r23Roca) return;
    const pistes = [obj.name, obj.userData?.moble, obj.parent?.name, mat.name]
      .filter((x) => typeof x === 'string' && x.length > 0).join(' ');
    if (!pistes) return;
    if (EXCLOSOS.test(pistes)) return;       // la Barraca, sencera, fora
    const regla = regles.find((rg) => rg.patro.test(pistes));
    if (!regla) return;

    const variant = k % VARIANTS.length;
    k++;
    const crear = regla.clau === 'terra' ? crearTerra : crearRoca;
    const terreny = /^(caixes|sostres)_/.test(obj.name);
    const acabat = terreny ? 'lloses' : 'natural';
    const tallar = (canvas, gris) => terreny ? tallarLloses(canvas, variant, gris) : canvas;
    const albedo = tex(terreny ? acabat : `${acabat}_${regla.clau}_${variant}`, () => tallar(crear(variant, { mida }), false), false);
    if (!albedo) return;
    const relleu = terreny ? albedo : tex(`${acabat}_bump_${variant}`,
      () => tallar(crearRocaRelleu(variant, { mida: Math.min(MIDES.relleu, mida) }), true), true);

    const matNou = clonar ? (mat.clone ? mat.clone() : mat) : mat;
    matNou.userData = { ...(matNou.userData ?? {}) };
    matNou.map = albedo;
    if (relleu) {
      // En Three.js el mapa de normals genèric anul·la el relleu de les fissures.
      matNou.normalMap = null;
      matNou.bumpMap = relleu;
      matNou.bumpScale = bumpScale;
    }
    matNou.color?.setHex?.(0xffffff);
    if (terreny) {
      if (!albedo.userData.pintat) {
        albedo.userData.pintat = true;
        pintarTerreny(albedo, 'estrats_cau.webp');
      }
      matNou.color?.setHex?.(regla.clau === 'terra' ? 0xffc49a : 0xb6d8ff);
      // Projectem els estrats en el pla de cada cara i compartim les coordenades del relleu.
      matNou.onBeforeCompile = (programa) => {
        programa.vertexShader = programa.vertexShader.replace('#include <uv_vertex>', `
          #include <uv_vertex>
          #if defined(USE_INSTANCING) && defined(USE_MAP)
            vec3 lloc = (instanceMatrix * vec4(position, 1.0)).xyz;
            vec2 tall = abs(normal.y) > 0.7 ? lloc.xz : vec2(lloc.x + lloc.z, -lloc.y);
            // Deformació suau al vèrtex, compartida pels blocs veïns.
            tall += 0.165 * sin(tall.yx * vec2(0.93, 1.17) + tall * 0.61);
            vMapUv = mat2(0.175, 0.046, 0.046, -0.175) * tall;
            #ifdef USE_BUMPMAP
              vBumpMapUv = vMapUv;
            #endif
          #endif`);
      };
    }
    matNou.roughness = 0.84;
    matNou.metalness = 0;
    matNou.userData.r23Roca = `${regla.clau}_${variant}`;
    matNou.needsUpdate = true;
    if (clonar) obj.material = matNou;
    obj.userData = { ...(obj.userData ?? {}), r23Roca: matNou.userData.r23Roca };

    out.canviats++;
    if (!out.variants.includes(variant)) out.variants.push(variant);
    if (!out.noms.includes(regla.clau)) out.noms.push(regla.clau);
    out.perMalla.push({ nom: pistes.trim(), clau: regla.clau, variant });
  });
  // El mateix llenç dona gra als carreus, sense duplicar la textura en memòria.
  const estrats = cache.get(`lloses|${mida}|${repeticions}`);
  const relleu = escena.getObjectByName?.('paisatge_cingle')?.material;
  if (estrats && relleu && !relleu.userData.r23Estrats) {
    relleu.userData.r23Estrats = true;
    relleu.map = estrats;
    relleu.bumpMap = estrats;
    relleu.bumpScale = 0.024;
    relleu.onBeforeCompile = programa => {
      programa.vertexShader = programa.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        vMapUv = uv * 0.43 + instanceMatrix[3].xz * 0.217;
        vBumpMapUv = vMapUv;`);
      programa.fragmentShader = programa.fragmentShader.replace('#include <map_fragment>', `
        vec3 estrat = texture2D(map, vMapUv).rgb;
        float gra = dot(estrat, vec3(0.33, 0.53, 0.14));
        diffuseColor.rgb *= clamp(0.44 + gra * 3.2, 0.49, 1.68);`);
    };
    relleu.needsUpdate = true;
  }
  return out;
}

/** Mides reals de les textures (per a la prova i per a la fitxa). */
export function amidarRoca() {
  const files = [];
  for (let i = 0; i < VARIANTS.length; i++) {
    const c = crearRoca(i, { mida: 256 });
    const rl = crearRocaRelleu(i, { mida: 256 });
    const t = crearTerra(i, { mida: 256 });
    files.push({
      nom: VARIANTS[i].nom,
      roca: c ? `${c.width}×${c.height}` : 'no canvas',
      relleu: rl ? `${rl.width}×${rl.height}` : 'no canvas',
      terra: t ? `${t.width}×${t.height}` : 'no canvas',
    });
  }
  return files;
}

export default {
  VERSIO_ROCA,
  VARIANTS,
  crearRoca,
  crearRocaRelleu,
  crearTerra,
  crearTextures,
  aplicarRoca,
  amidarRoca,
  REGLES,
  EXCLOSOS,
};
