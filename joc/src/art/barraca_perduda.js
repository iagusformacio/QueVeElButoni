/**
 * S-SEC1 · La Barraca perduda (joc/src/art/barraca_perduda.js) — art.barraca_2026
 * CAIXA · R23.6 · contracte 1.1.0 · versió 23.6.0
 *
 * Una barraca de l'Horta d'abans: planta rectangular, parets de calç blanques, teulada
 * de dos aigües de palla de sisca amb gran volada, porta i finestra de fusta blava, sòcol
 * de pedra i fumeral. Quan la trobes està soterrada: damunt del camp només es veu la palla,
 * com una llometa. En descobrir-la ix de la terra i es queda dreta.
 *
 * Tot el que es pinta va en canvas: la palla (512²), el seu relleu per al bumpMap (512²),
 * la calç (512²) i la fusta blava (512²). Cap imatge extern.
 *
 * Què fa este mòdul i què no:
 *   · FA les textures, la geometria i l'animació de traure-la de la terra.
 *   · NO decidix on va: la zona amagada (nivell.zones[] amb `amagada: true`) i la cinemàtica
 *     de càmera són d'ELENA; la llum de l'escena i el moment, del motor (IAGUS).
 *
 * Ús a la jugabilitat:
 *   import { crearBarraca, revelarBarraca } from '../art/barraca_perduda.js';
 *   const { grup } = crearBarraca();           // ja ve soterrada
 *   escena.add(grup);
 *   // quan es revela la zona 'barraca':
 *   revelarBarraca(grup, { durada: 1.9 });
 */

import * as THREE from 'three';

export const VERSIO_BARRACA = '23.6.0';

/** Mides en unitats del món (una casella = 1). La barraca ocupa unes 3×2,5 caselles. */
export const MESURES_BARRACA = Object.freeze({
  ample: 3.30,      // façana (eix X)
  llarg: 2.60,      // fondària (eix Z)
  altMur: 1.95,     // a la primera fila de la teulada
  gruixPalla: 0.16,
  volada: 0.34,     // ràfec
  angle: 0.46,      // ~26°, la inclinació de la palla de sisca
  socol: 0.13,
  doorAmple: 1.00,
  doorAlt: 1.80,
});

/** Colors. La porta és blau de fosc envellit (no un blau de caramel: res saturat fora del foc). */
export const COLORS_BARRACA = Object.freeze({
  calc: 0xf4f0e9,
  calc_fosca: 0xd6ccb6,
  palla: 0xc2a05c,
  palla_fosca: 0x86682f,
  blau: 0x4a6f8a,
  blau_fosc: 0x33536a,
  fusta: 0x6e4c33,
  pedra: 0x7c7468,
  fumeral: 0xe8e1d2,
});

/* ───────────────────────────── helpers de pintura ───────────────────────────── */

/** Generador pseudoaleatori estable (mulberry32): la mateixa llavor, la mateixa textura. */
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

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

/** Taca radial suau: la base de quasi tot el que es pinta ací. */
function taca(ctx, x, y, r, color, alfa) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
  g.addColorStop(0, color.replace('ALFA', String(alfa)));
  g.addColorStop(1, color.replace('ALFA', '0'));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
  ctx.fill();
}

/** Gra fi: lleva el plàstic a qualsevol color pla. */
function gra(ctx, mida, quantitat, alfa, llavor) {
  const r = rng(llavor);
  const im = ctx.getImageData(0, 0, mida, mida);
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * alfa * 255;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(im, 0, 0);
  void quantitat;
}

function llenç(mida) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = mida;
  return c;
}

function textura(canvas, { repeticions = [1, 1], srgb = true, aniso = 4 } = {}) {
  if (!canvas) return null;
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeticions[0], repeticions[1]);
  t.anisotropy = aniso;
  if (srgb && 'colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/* ───────────────────────────── les textures ───────────────────────────── */

/**
 * Palla de sisca: 512². Palles tirades avall, tres lligams horitzontals, la vora del ràfec
 * fosca i líquens. Es repeteix en vertical a cada aiguavés.
 */
export function crearPalla({ mida = 512, llavor = 3 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor);

  // base: daurat dalt, més gris i fosc baix (la pluja hi pega)
  const g = ctx.createLinearGradient(0, 0, 0, mida);
  g.addColorStop(0, '#c9a768');
  g.addColorStop(0.42, '#a5843f');
  g.addColorStop(0.78, '#7d6230');
  g.addColorStop(1, '#54401d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, mida, mida);

  // palles: 2.600 traços prims, amb el seu to i la seua inclinació
  for (let i = 0; i < 3600; i++) {
    const x0 = r() * mida;
    const y0 = r() * mida;
    const llarg = 20 + r() * 120;
    const desv = (r() - 0.5) * 10;
    const clar = r();
    ctx.strokeStyle = clar > 0.72
      ? `rgba(255,242,196,${0.16 + r() * 0.22})`
      : clar > 0.34
        ? `rgba(198,162,92,${0.14 + r() * 0.18})`
        : `rgba(74,54,22,${0.16 + r() * 0.24})`;
    ctx.lineWidth = 0.8 + r() * 2.1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + desv * 0.4, y0 + llarg * 0.6, x0 + desv, y0 + llarg);
    ctx.stroke();
  }

  // lligams: cada 128 px, una corda fosca amb punts de costura
  for (let y = 128; y < mida; y += 256) {
    ctx.fillStyle = 'rgba(58,42,20,0.34)';
    ctx.fillRect(0, y, mida, 7 + r() * 3);
    ctx.fillStyle = 'rgba(255,228,170,0.16)';
    ctx.fillRect(0, y + 8, mida, 2);
    for (let x = 6; x < mida; x += 22) {
      ctx.fillStyle = `rgba(38,26,12,${0.28 + r() * 0.2})`;
      ctx.fillRect(x, y + 1, 2, 7);
    }
  }

  // bandes d'aigua: la pluja deixa el seu camí
  for (let i = 0; i < 7; i++) {
    const y = r() * mida;
    const h = 6 + r() * 26;
    const g2 = ctx.createLinearGradient(0, y, 0, y + h);
    g2.addColorStop(0, `rgba(40,28,10,${0.10 + r() * 0.10})`);
    g2.addColorStop(1, 'rgba(40,28,10,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, y, mida, h);
  }

  // líquens i humitat baix
  for (let i = 0; i < 26; i++) {
    const x = r() * mida;
    const y = mida * (0.55 + r() * 0.45);
    taca(ctx, x, y, 12 + r() * 46, 'rgba(96,104,54,ALFA)', 0.06 + r() * 0.1);
  }
  // el ràfec, més fosc i amb la punta esfilagarsada
  for (let i = 0; i < 90; i++) {
    const x = r() * mida;
    const h = 10 + r() * 46;
    ctx.fillStyle = `rgba(28,20,10,${0.05 + r() * 0.12})`;
    ctx.fillRect(x, mida - h, 1.4 + r() * 2.6, h);
  }
  gra(ctx, mida, 1, 0.055, llavor + 11);
  return c;
}

/** El mateix però en gris, per al bumpMap de la palla (les palles en relleu). */
export function crearPallaRelleu({ mida = 512, llavor = 4 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor);
  ctx.fillStyle = '#8c8c8c';
  ctx.fillRect(0, 0, mida, mida);
  for (let i = 0; i < 2600; i++) {
    const x0 = r() * mida;
    const y0 = r() * mida;
    const llarg = 14 + r() * 96;
    const clar = r();
    ctx.strokeStyle = clar > 0.5 ? `rgba(255,255,255,${0.16 + r() * 0.26})` : `rgba(0,0,0,${0.12 + r() * 0.24})`;
    ctx.lineWidth = 0.8 + r() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + (r() - 0.5) * 8, y0 + llarg);
    ctx.stroke();
  }
  for (let y = 128; y < mida; y += 256) {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(0, y, mida, 9);
  }
  return c;
}

/**
 * Calç: 512². Blanc brut amb clapes grises, esquerdes fines i la vora de baix humida
 * (verd-gris), que és on la terra toca la paret.
 */
export function crearCalc({ mida = 512, llavor = 5 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor);
  ctx.fillStyle = hex(COLORS_BARRACA.calc);
  ctx.fillRect(0, 0, mida, mida);

  for (let i = 0; i < 190; i++) {
    taca(ctx, r() * mida, r() * mida, 20 + r() * 90,
      r() > 0.45 ? 'rgba(196,184,164,ALFA)' : 'rgba(255,255,250,ALFA)', 0.04 + r() * 0.07);
  }
  // esquerdes: dos o tres camins que baixen
  for (let i = 0; i < 5; i++) {
    let x = r() * mida;
    let y = r() * mida * 0.5;
    ctx.strokeStyle = 'rgba(120,110,96,0.30)';
    ctx.lineWidth = 1 + r();
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 9; j++) {
      x += (r() - 0.5) * 26;
      y += 12 + r() * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // la humitat de baix
  const gb = ctx.createLinearGradient(0, mida * 0.62, 0, mida);
  gb.addColorStop(0, 'rgba(118,120,92,0)');
  gb.addColorStop(0.7, 'rgba(104,108,80,0.22)');
  gb.addColorStop(1, 'rgba(84,90,66,0.58)');
  ctx.fillStyle = gb;
  ctx.fillRect(0, mida * 0.62, mida, mida * 0.38);
  // foradets i taques d'argila
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(150,132,104,${0.05 + r() * 0.12})`;
    ctx.beginPath();
    ctx.arc(r() * mida, r() * mida, 1 + r() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  gra(ctx, mida, 1, 0.04, llavor + 3);
  return c;
}

/**
 * Fusta blava: 512². Cinc posts verticals, pintura envellida, vetes, nucs i el blau pelat
 * on la fusta es veu per davall. Servix per a la porta, la finestra i les finestretes.
 */
export function crearFustaBlava({ mida = 512, llavor = 9, posts = 5 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor);
  const ample = mida / posts;

  for (let p = 0; p < posts; p++) {
    const x0 = p * ample;
    const jit = (r() - 0.5) * 0.14;
    const base = new THREE.Color(COLORS_BARRACA.blau);
    base.offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.05, jit * 0.25);
    ctx.fillStyle = `#${base.getHexString()}`;
    ctx.fillRect(x0, 0, ample, mida);

    // vetes
    for (let i = 0; i < 26; i++) {
      const x = x0 + r() * ample;
      ctx.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.05})` : `rgba(18,28,38,${0.05 + r() * 0.09})`;
      ctx.lineWidth = 0.6 + r() * 1.6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + (r() - 0.5) * 8, mida * 0.35, x + (r() - 0.5) * 8, mida * 0.7, x + (r() - 0.5) * 5, mida);
      ctx.stroke();
    }
    // pintura pelada: s'hi veu la fusta
    for (let i = 0; i < 9; i++) {
      const x = x0 + r() * ample;
      const y = r() * mida;
      taca(ctx, x, y, 3 + r() * 12, 'rgba(110,76,51,ALFA)', 0.18 + r() * 0.3);
    }
    // junta fosca entre posts
    ctx.fillStyle = 'rgba(10,20,28,0.55)';
    ctx.fillRect(x0, 0, 1.6, mida);
    // claus
    for (const y of [mida * 0.10, mida * 0.88]) {
      ctx.fillStyle = 'rgba(30,38,44,0.8)';
      ctx.beginPath();
      ctx.arc(x0 + ample * 0.5, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(210,220,228,0.45)';
      ctx.beginPath();
      ctx.arc(x0 + ample * 0.5 - 0.7, y - 0.7, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // bandes d'envelliment: el sol i la pluja ratllen la fusta
  for (let i = 0; i < 22; i++) {
    const y = r() * mida;
    const h = 3 + r() * 12;
    ctx.fillStyle = r() > 0.5 ? `rgba(228,238,244,${0.02 + r() * 0.05})` : `rgba(16,26,34,${0.03 + r() * 0.07})`;
    ctx.fillRect(0, y, mida, h);
  }

  // la vora de baix, més bruta (arriba el fang)
  const gb = ctx.createLinearGradient(0, mida * 0.8, 0, mida);
  gb.addColorStop(0, 'rgba(20,24,20,0)');
  gb.addColorStop(1, 'rgba(20,24,20,0.38)');
  ctx.fillStyle = gb;
  ctx.fillRect(0, mida * 0.8, mida, mida * 0.2);
  gra(ctx, mida, 1, 0.05, llavor + 5);
  return c;
}

/**
 * Totes les textures de colp, ja embolcallades i lligades a la seua repetició.
 * @returns {{palla: THREE.Texture, pallaRelleu: THREE.Texture, calc: THREE.Texture, fusta: THREE.Texture}}
 */
export function crearTexturesBarraca({ mida = 512 } = {}) {
  const calc = crearCalc({ mida: 512 });
  const palla = crearPalla({ mida: 512 });
  const relleu = crearPallaRelleu({ mida: 512 });
  const fusta = crearFustaBlava({ mida: 512 });
  void mida;
  return {
    calc: textura(calc, { repeticions: [2, 1] }),
    palla: textura(palla, { repeticions: [4, 1.2] }),
    pallaRelleu: textura(relleu, { repeticions: [4, 1.2], srgb: false }),
    fusta: textura(fusta, { repeticions: [1, 1] }),
  };
}

/* ───────────────────────────── la geometria ───────────────────────────── */

function escalaUV(geom, u, v) {
  const uv = geom.getAttribute('uv');
  if (!uv) return geom;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  uv.needsUpdate = true;
  return geom;
}

/** Mou les UV (per a triar una banda concreta d'una textura). */
function desplacUV(geom, du, dv) {
  const uv = geom.getAttribute('uv');
  if (!uv) return geom;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + du, uv.getY(i) + dv);
  uv.needsUpdate = true;
  return geom;
}

/** Un triangle de pinyó (la paret que puja fins al carener). */
function triangle(ample, z0, z1, alt) {
  const g = new THREE.BufferGeometry();
  // orientat a l'eix X: el triangle viu en el pla YZ
  const zc = (z0 + z1) / 2;
  // orde antihorari vist des de +X, perquè la cara de davant mire cap a fora
  const pos = new Float32Array([
    0, 0, z1 - zc,
    0, 0, z0 - zc,
    0, alt, 0,
  ]);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0.5, 1]), 2));
  g.translate(0, 0, zc);
  return g;
}

/**
 * La barraca en quatre geometries (una per material). La base queda a y = 0 i la façana
 * mira a +Z.
 *
 * @param {{ample?:number, llarg?:number, altMur?:number, angle?:number, volada?:number}} [op]
 * @returns {{murs:THREE.BufferGeometry, palla:THREE.BufferGeometry, fusta:THREE.BufferGeometry,
 *            pedra:THREE.BufferGeometry, mesures:{ample:number,llarg:number,altMur:number,
 *            altCarener:number,altTotal:number,angle:number}}}
 */
export function construirGeometriaBarraca(op = {}) {
  const ample = op.ample ?? MESURES_BARRACA.ample;
  const llarg = op.llarg ?? MESURES_BARRACA.llarg;
  const altMur = op.altMur ?? MESURES_BARRACA.altMur;
  const angle = op.angle ?? MESURES_BARRACA.angle;
  const volada = op.volada ?? MESURES_BARRACA.volada;
  const gruix = MESURES_BARRACA.gruixPalla;

  const migZ = llarg / 2;
  const rise = Math.tan(angle) * migZ;
  const altCarener = altMur + rise;

  /* murs: caixa + dos pinyons */
  const mursPeces = [escalaUV(new THREE.BoxGeometry(ample, altMur, llarg).translate(0, altMur / 2, 0), 2.2, 1)];
  for (const signe of [-1, 1]) {
    const t = triangle(ample, -migZ, migZ, rise);
    t.translate((signe * ample) / 2, altMur, 0);
    if (signe < 0) {
      // la de darrere mira cap a -X: la girem i li girem també les normals
      t.scale(-1, 1, 1);
      const n = t.getAttribute('normal');
      for (let i = 0; i < n.count; i++) n.setX(i, -1);
      n.needsUpdate = true;
    }
    mursPeces.push(escalaUV(t, 1, 1));
  }

  /* palla: dos aiguavessos inclinats, el carener i la barba del ràfec */
  const llargAigue = Math.hypot(migZ + volada, rise);
  const pallaPeces = [];
  for (const signe of [-1, 1]) {
    const aigue = new THREE.BoxGeometry(ample + volada * 2, gruix, llargAigue);
    escalaUV(aigue, 1.5, 1);
    aigue.rotateX(signe * angle);
    aigue.translate(0, altMur + rise / 2 + gruix * 0.5 * Math.cos(angle), signe * (migZ + volada) / 2);
    pallaPeces.push(aigue);
  }
  // el carener: un cilindre de palla
  const carener = new THREE.CylinderGeometry(0.17, 0.15, ample + volada * 2, 8, 1);
  escalaUV(carener, 1.5, 0.10);
  desplacUV(carener, 0, 0.88); // la banda fosca de la palla
  carener.rotateZ(Math.PI / 2);
  carener.translate(0, altCarener + gruix * 0.72, 0);
  pallaPeces.push(carener);
  // barba del ràfec: dos llistons prims a la punta de cada aiguavés
  for (const signe of [-1, 1]) {
    const barba = new THREE.BoxGeometry(ample + volada * 2, gruix * 0.55, 0.10);
    escalaUV(barba, 1.5, 0.10);
    desplacUV(barba, 0, 0.86); // la vora de la palla, més fosca
    barba.translate(0, 0, 0);
    barba.rotateX(signe * angle);
    barba.translate(0, altMur + rise * 0.02 - gruix * 0.1, signe * (migZ + volada));
    pallaPeces.push(barba);
  }

  /* fusta blava: porta de dos fulls, marc, finestra i porticons */
  const fustaPeces = [];
  const da = MESURES_BARRACA.doorAmple;
  const alta = MESURES_BARRACA.doorAlt;
  const zFaçana = migZ;
  const dx = -ample * 0.16; // la porta, un poc a l'esquerra de la façana
  for (const signe of [-1, 1]) {
    const full = new THREE.BoxGeometry(da / 2 - 0.02, alta, 0.08);
    escalaUV(full, 1, 1);
    full.translate(dx + signe * (da / 4 + 0.01), alta / 2, zFaçana + 0.045);
    fustaPeces.push(full);
  }
  // marc
  const marc = [
    [0.10, alta + 0.14, 0.12, dx - da / 2 - 0.05, (alta + 0.14) / 2, zFaçana + 0.06],
    [0.10, alta + 0.14, 0.12, dx + da / 2 + 0.05, (alta + 0.14) / 2, zFaçana + 0.06],
    [da + 0.20, 0.11, 0.12, dx, alta + 0.10, zFaçana + 0.06],
  ];
  for (const [w, h, d, x, y, z] of marc) {
    const p = new THREE.BoxGeometry(w, h, d);
    escalaUV(p, 0.4, 0.4);
    p.translate(x, y, z);
    fustaPeces.push(p);
  }
  // el pom i els golps
  const pom = new THREE.SphereGeometry(0.035, 6, 5);
  pom.translate(dx + 0.10, alta * 0.52, zFaçana + 0.10);
  fustaPeces.push(pom);

  // finestra amb porticons oberts, a la dreta
  const fx = ample * 0.26;
  const fy = altMur * 0.60;
  const ampF = 0.62;
  const altF = 0.56;
  const marcF = new THREE.BoxGeometry(ampF + 0.12, altF + 0.12, 0.09);
  escalaUV(marcF, 0.6, 0.6);
  marcF.translate(fx, fy, zFaçana + 0.05);
  fustaPeces.push(marcF);
  const vidre = new THREE.BoxGeometry(ampF, altF, 0.03);
  vidre.translate(fx, fy, zFaçana + 0.09);
  fustaPeces.push(vidre);
  for (const signe of [-1, 1]) {
    const porticon = new THREE.BoxGeometry(ampF / 2, altF + 0.04, 0.05);
    escalaUV(porticon, 0.5, 1);
    porticon.rotateY(signe * 0.62);
    porticon.translate(fx + signe * (ampF * 0.56), fy, zFaçana + 0.20);
    fustaPeces.push(porticon);
  }
  // llistó de la finestra
  const ampit = new THREE.BoxGeometry(ampF + 0.24, 0.07, 0.16);
  escalaUV(ampit, 0.6, 0.3);
  ampit.translate(fx, fy - altF / 2 - 0.08, zFaçana + 0.11);
  fustaPeces.push(ampit);

  // caps de biga davall del ràfec: la barraca sempre els ensenya
  for (const signe of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = -ample / 2 + (i + 0.5) * (ample / 4);
      const biga = new THREE.BoxGeometry(0.09, 0.09, 0.30);
      escalaUV(biga, 0.3, 1);
      biga.translate(x, altMur - 0.02, signe * (migZ + 0.10));
      fustaPeces.push(biga);
    }
  }

  /* pedra: el sòcol i el graó de la porta */
  const pedraPeces = [];
  const socol = new THREE.BoxGeometry(ample + 0.07, MESURES_BARRACA.socol, llarg + 0.07);
  socol.translate(0, MESURES_BARRACA.socol / 2, 0);
  pedraPeces.push(socol);
  const grao = new THREE.BoxGeometry(da + 0.42, 0.14, 0.42);
  grao.translate(dx, 0.07, zFaçana + 0.24);
  pedraPeces.push(grao);

  /* el fumeral: una columna de calç a la testera, amb barret de pedra */
  const fumX = ample / 2 + 0.40;
  const fumZ = -migZ * 0.30;
  const altFum = altCarener + 0.22;
  const fum = new THREE.BoxGeometry(0.26, altFum, 0.26);
  escalaUV(fum, 0.4, 1.6);
  fum.translate(fumX, altFum / 2, fumZ);
  mursPeces.push(fum);
  const coll = new THREE.BoxGeometry(0.36, 0.07, 0.36);
  coll.translate(fumX, altFum * 0.72, fumZ);
  pedraPeces.push(coll);
  // el barret: dos aiguavessos xicotets de pedra
  for (const signe of [-1, 1]) {
    const cap = new THREE.BoxGeometry(0.54, 0.06, 0.36);
    cap.rotateX(signe * 0.42);
    cap.translate(fumX, altFum + 0.10, fumZ + signe * 0.10);
    pedraPeces.push(cap);
  }
  // la sutja: el fum ha embrutat la punta del fumeral
  const sutja = new THREE.BoxGeometry(0.27, 0.22, 0.27);
  escalaUV(sutja, 0.3, 0.2);
  desplacUV(sutja, 0, 0.86);
  sutja.translate(fumX, altFum - 0.12, fumZ);
  pallaPeces.push(sutja); // amb la banda fosca de la palla pareix sutja

  const uneix = (llista) => fusiona(llista);
  return {
    murs: uneix(mursPeces),
    palla: uneix(pallaPeces),
    fusta: uneix(fustaPeces),
    pedra: uneix(pedraPeces),
    mesures: { ample, llarg, altMur, altCarener, altTotal: altCarener + gruix, angle },
  };
}

/** Fusió simple de geometries (sense dependre de res extern): només posició, normal i uv. */
function fusiona(geometries) {
  const attrs = ['position', 'normal', 'uv'];
  // atenció: comptar DESPRÉS de passar a no indexat, o el buffer queda curt
  const llesta = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const g of llesta) total += g.getAttribute('position').count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let v = 0;
  for (const ng of llesta) {
    const p = ng.getAttribute('position');
    const n = ng.getAttribute('normal');
    const u = ng.getAttribute('uv');
    pos.set(p.array, v * 3);
    if (n) nor.set(n.array, v * 3);
    if (u) uv.set(u.array, v * 2);
    v += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  void attrs;
  for (const g of geometries) g.dispose?.();
  return out;
}

/* ───────────────────────────── la malla ───────────────────────────── */

/**
 * Muntala: un grup amb quatre malles (murs, palla, fusta, pedra), ja soterrada.
 *
 * @param {{soterrada?:number, textures?:object, op?:object}} [opcions]
 * @returns {{grup:THREE.Group, materials:object, geometries:object, mesures:object, grups:object}}
 */
export function crearBarraca(opcions = {}) {
  const geo = construirGeometriaBarraca(opcions.op ?? {});
  const tex = opcions.textures ?? crearTexturesBarraca();

  const materials = {
    murs: new THREE.MeshStandardMaterial({
      map: tex.calc, color: 0xffffff, roughness: 0.97, metalness: 0,
    }),
    palla: new THREE.MeshStandardMaterial({
      map: tex.palla, bumpMap: tex.pallaRelleu, bumpScale: 0.06, roughness: 1, metalness: 0,
    }),
    fusta: new THREE.MeshStandardMaterial({
      map: tex.fusta, color: 0xffffff, roughness: 0.74, metalness: 0.04,
    }),
    pedra: new THREE.MeshStandardMaterial({
      color: COLORS_BARRACA.pedra, roughness: 0.98, metalness: 0,
    }),
  };

  const grup = new THREE.Group();
  grup.name = 'barraca_perduda';
  const grups = {};
  const parelles = [['murs', 'murs'], ['palla', 'palla'], ['fusta', 'fusta'], ['pedra', 'pedra']];
  for (const [clau, nom] of parelles) {
    const malla = new THREE.Mesh(geo[clau], materials[clau]);
    malla.name = `barraca_${nom}`;
    malla.castShadow = true;
    malla.receiveShadow = true;
    grup.add(malla);
    grups[clau] = malla;
  }

  grup.userData.barraca = {
    versio: VERSIO_BARRACA,
    mesures: geo.mesures,
    soterrada: opcions.soterrada ?? 0.66,
    revelada: false,
  };
  soterrarBarraca(grup, grup.userData.barraca.soterrada);
  return { grup, materials, geometries: geo, mesures: geo.mesures, grups };
}

/** Deixa la barraca dins de la terra: només la palla trau el cap. 0 = dreta, 1 = colgada. */
export function soterrarBarraca(grup, fraccio = 0.66) {
  const alt = grup.userData.barraca?.mesures?.altTotal ?? 2.4;
  grup.position.y = -Math.max(0, Math.min(0.95, fraccio)) * alt;
  grup.userData.barraca.soterrada = fraccio;
  grup.userData.barraca.revelada = fraccio <= 0.001;
  return grup.position.y;
}

/**
 * La trau de la terra. És l'animació curta que acompanya el descobriment (1,9 s): puja fent
 * un xic de sobrassalt, com si arrancaren les arrels, i s'hi queda. La càmera i el text són
 * d'ELENA.
 *
 * @param {THREE.Group} grup
 * @param {{durada?:number, retard?:number, onAcabar?:Function}} [op]
 * @returns {{promesa:Promise<void>, aturar:Function}}
 */
export function revelarBarraca(grup, op = {}) {
  const durada = op.durada ?? 1.9;
  const retard = op.retard ?? 0.12;
  const dades = grup.userData.barraca;
  if (!dades) return { promesa: Promise.resolve(), aturar: () => {} };
  const desde = grup.position.y;
  const fins = 0;
  let mort = false;
  let raf = null;
  let inici = 0;
  const pas = () => {
    const t = Math.min(1, (performance.now() - inici) / 1000 / durada);
    const e = 1 - Math.pow(1 - t, 3);
    // un parell de sotragades al final, com si la terra la deixara anar
    const sobrassalt = t > 0.82 ? Math.sin((t - 0.82) * 34) * 0.012 * (1 - t) / 0.18 : 0;
    grup.position.y = desde + (fins - desde) * e + sobrassalt;
    if (t >= 1) {
      grup.position.y = fins;
      dades.revelada = true;
      dades.soterrada = 0;
      op.onAcabar?.(grup);
      return true;
    }
    return false;
  };
  // El primer tram és el retard: la terra cruixix abans de moure's.
  const comencar = () => {
    inici = performance.now();
    const bucle = () => {
      if (mort) return;
      if (!pas()) raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);
  };
  const temps = setTimeout(comencar, retard * 1000);
  return {
    promesa: new Promise((res) => {
      const espera = setInterval(() => {
        if (dades.revelada || mort) {
          clearInterval(espera);
          res();
        }
      }, 60);
    }),
    aturar: () => {
      mort = true;
      clearTimeout(temps);
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      grup.position.y = fins;
      dades.revelada = true;
      dades.soterrada = 0;
    },
  };
}

/** Comprovació ràpida per a la prova i per a qui dubte: què hi ha dins del grup. */
export function amidarBarraca(grup) {
  const out = { noms: [], triangles: 0, materials: 0 };
  const mats = new Set();
  grup.traverse((o) => {
    if (!o.isMesh) return;
    out.noms.push(o.name);
    const g = o.geometry;
    const n = g.index ? g.index.count / 3 : g.getAttribute('position').count / 3;
    out.triangles += n;
    mats.add(o.material);
  });
  out.materials = mats.size;
  return out;
}

export default {
  VERSIO_BARRACA,
  MESURES_BARRACA,
  COLORS_BARRACA,
  crearPalla,
  crearPallaRelleu,
  crearCalc,
  crearFustaBlava,
  crearTexturesBarraca,
  construirGeometriaBarraca,
  crearBarraca,
  soterrarBarraca,
  revelarBarraca,
  amidarBarraca,
};
