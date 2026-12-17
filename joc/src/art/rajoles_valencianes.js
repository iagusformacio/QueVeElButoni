// La rajola procedimental es manté si es juga sense connexió i falta la pintura.
const pintures = new Map();
export function pintarTerreny(textura, nom) {
  if (typeof Image === 'undefined' || !textura?.image?.getContext) return;
  if (!pintures.has(nom)) {
    const imatge = new Image();
    const carrega = new Promise((resoldre) => {
      imatge.onload = () => {
        pintures.delete(nom);
        resoldre(imatge);
      };
      imatge.onerror = () => {
        pintures.delete(nom);
        resoldre(null);
      };
      imatge.src = new URL(nom, import.meta.url).href;
    });
    pintures.set(nom, carrega);
  }
  pintures.get(nom).then((imatge) => {
    if (!imatge) return;
    const c = textura.image;
    const pinzell = c.getContext('2d');
    pinzell.imageSmoothingQuality = 'high';
    // Solapem les vores en els dos eixos sense duplicar els motius en espill.
    const n = c.width;
    const marge = Math.round(n * 0.105);
    const banda = llenç(n + marge);
    const b = banda.getContext('2d');
    b.imageSmoothingQuality = 'high';
    b.drawImage(imatge, 0, 0, banda.width, banda.height);
    for (let i = 0; i < marge; i++) {
      b.globalAlpha = 1 - i / marge;
      b.drawImage(banda, n + i, 0, 1, banda.height, i, 0, 1, banda.height);
      b.drawImage(banda, 0, n + i, n, 1, 0, i, n, 1);
    }
    pinzell.drawImage(banda, 0, 0);
    textura.needsUpdate = true;
  });
}

/**
 * R23.1 · RAJOLA VALENCIANA A TOT ARREU (CAIXA, 30/10/2026)
 * ---------------------------------------------------------
 * Cada sala té el seu sòl, pintat a mà i a 1024²: Manises blau i blanc, socarrat
 * roig, hidràulica de colors, fang cuit, pedra del Racó i brasa de la Perola.
 * A més: **sòcol de rajola** per a les parets de les sales, **rajola trencada**
 * als passadissos i una **vora de rajola** per a la interfície.
 *
 * Regla de la casa (O4 i R23): la paleta guia, no filtra. Res de quantitzar ni
 * de posteritzar: la textura es pinta amb el que es veu de veritat — juntes
 * gastades, escantellats, pèrdua de lluentor, un punt de calç — i el color
 * saturat queda per als caramels, el foc, la màgia i els ulls.
 *
 * Servei: `art.rajoles_2026`.
 *
 *   import { crearSolSala, crearSocol, crearPassadis, aplicarRajoles } from './rajoles_valencianes.js';
 *   const textura = crearSolSala('rondalles');        // canvas 1024²
 *   aplicarRajoles(escena, THREE);                    // post-pass damunt de sols_sol_*
 *
 * No toca `nucli/` ni `motor/`: només mira noms de malla que ja existixen
 * (`sols_sol_<sala>`, `sols_sol`, `sols_sol_monstres`, `sols_sol_herois`).
 */

/* ─────────────────────────── paletes ─────────────────────────── */

/**
 * Cada sala, el seu sòl. `motiu` decidix el dibuix de la rajola; els colors són
 * els de la ceràmica valenciana de veritat, apagats a posta.
 */
export const PALETES = Object.freeze({
  rondalles: {
    nom: 'Manises blau i blanc', motiu: 'estrella',
    fons: '#e7e0d1', fons2: '#ded5c3', tinta: '#2f4a6b', tinta2: '#4a6d92',
    junta: '#b9b0a0', vora: '#8f867a',
  },
  bar: {
    nom: 'Hidràulica del Bar', motiu: 'arabesc',
    fons: '#e3d8c2', fons2: '#d6c9ae', tinta: '#8c5a2b', tinta2: '#3f6b63',
    junta: '#aaa08c', vora: '#7a6a4f',
  },
  trinquet: {
    nom: 'Hidràulica del Trinquet', motiu: 'rombe',
    fons: '#dfd6bd', fons2: '#d0c6a8', tinta: '#3f5f3f', tinta2: '#8c6a2b',
    junta: '#a79d84', vora: '#6b6448',
  },
  forn: {
    nom: 'Fang cuit del Forn', motiu: 'espiga',
    fons: '#c98a52', fons2: '#bd7c45', tinta: '#8a4a24', tinta2: '#e2c08a',
    junta: '#8a6a4a', vora: '#6b4a30',
  },
  cau: {
    nom: 'Socarrat del Cau', motiu: 'ocell',
    fons: '#b06a45', fons2: '#a4603d', tinta: '#5f3a24', tinta2: '#d8b98a',
    junta: '#7a563c', vora: '#5a3d28',
  },
  sac: {
    nom: 'Rajola basta del Sac', motiu: 'jute',
    fons: '#a98a63', fons2: '#9e805a', tinta: '#6b533a', tinta2: '#c9b48c',
    junta: '#7f6849', vora: '#5f4b33',
  },
  taller: {
    nom: 'Hidràulica del Taller', motiu: 'engranatge',
    fons: '#cdb9a8', fons2: '#c0ab9a', tinta: '#8f3b3b', tinta2: '#4a4a52',
    junta: '#9a8a7c', vora: '#6f5f52',
  },
  raco: {
    nom: 'Pedra del Racó', motiu: 'llamborda',
    fons: '#8d8a92', fons2: '#827f88', tinta: '#5c5a63', tinta2: '#a8a4ad',
    junta: '#5f5d66', vora: '#4a4850',
  },
  perola: {
    nom: 'Brasa de la Perola', motiu: 'brasa',
    fons: '#4a3f46', fons2: '#3f353c', tinta: '#7a2f2a', tinta2: '#c06a2a',
    junta: '#2f272d', vora: '#241d22',
  },
});

/** Sòl dels bàndols, per si el motor demana `sol_monstres` / `sol_herois`. */
export const PALETES_BANDOL = Object.freeze({
  monstres: { nom: 'Hidràulica morada', motiu: 'arabesc',
    fons: '#6a5478', fons2: '#614c6e', tinta: '#2f2438', tinta2: '#8f74a2', junta: '#4a3c55', vora: '#3b2f45' },
  herois: { nom: 'Hidràulica taronja', motiu: 'rombe',
    fons: '#b8834f', fons2: '#ab7846', tinta: '#6b3d1c', tinta2: '#d9ab74', junta: '#7d5c3a', vora: '#5f4529' },
  passadis: { nom: 'Rajola trencada', motiu: 'trencada',
    fons: '#7d8189', fons2: '#71757d', tinta: '#3f4f63', tinta2: '#9aa0a8', junta: '#565a62', vora: '#454952' },
});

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

function hex2rgb(h) {
  const s = h.replace('#', '');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

function rgb2css([r, g, b], a = 1) {
  return a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`;
}

function mescla(hex, cap, t) {
  const a = hex2rgb(hex); const b = hex2rgb(cap);
  return rgb2css([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
}

function llenç(mida) {
  const doc = typeof document !== 'undefined' ? document : null;
  if (!doc?.createElement) return null;
  const c = doc.createElement('canvas');
  c.width = mida; c.height = mida;
  return c;
}

/**
 * Gra fi de píxel: el que fa que una textura parega pintada i no un vector.
 * Es fa damunt de tot el llenç, una sola passada, amb soroll de baixa amplitud.
 */
function gra(ctx, ample, alt, llavor, forca = 5.5) {
  const im = ctx.getImageData(0, 0, ample, alt);
  const d = im.data; const r = rng(llavor + 977);
  for (let i = 0; i < d.length; i += 4) {
    const v = (r() - 0.5) * forca + (r() - 0.5) * forca * 0.5;
    d[i] += v; d[i + 1] += v; d[i + 2] += v * 0.85;
  }
  ctx.putImageData(im, 0, 0);
}

/** Juntes gastades: una línia recta mai no és recta ni del mateix to. */
function juntaGastada(ctx, x1, y1, x2, y2, color, gruix, r) {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const t0 = i / n; const t1 = (i + 1) / n;
    const jx = (r() - 0.5) * 1.6; const jy = (r() - 0.5) * 1.6;
    ctx.strokeStyle = mescla(color, '#ffffff', (r() - 0.5) * 0.12);
    ctx.lineWidth = gruix + (r() - 0.5) * 0.9;
    ctx.beginPath();
    ctx.moveTo(x1 + (x2 - x1) * t0 + jx, y1 + (y2 - y1) * t0 + jy);
    ctx.lineTo(x1 + (x2 - x1) * t1 + jx, y1 + (y2 - y1) * t1 + jy);
    ctx.stroke();
  }
}

/* ─────────────────────────── els motius ─────────────────────────── */

const MOTIUS = {
  estrella(ctx, cx, cy, R, P, r) {
    ctx.strokeStyle = P.tinta; ctx.lineWidth = R * 0.055; ctx.lineJoin = 'round';
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.22, cy + Math.sin(a) * R * 0.22);
      ctx.quadraticCurveTo(cx + Math.cos(a + 0.3) * R * 0.66, cy + Math.sin(a + 0.3) * R * 0.66,
        cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92, R * 0.05, 0, 7);
      ctx.fillStyle = P.tinta; ctx.fill();
    }
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.19, 0, 7); ctx.fillStyle = P.tinta2; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.10, 0, 7); ctx.fillStyle = P.fons; ctx.fill();
  },
  arabesc(ctx, cx, cy, R, P) {
    ctx.strokeStyle = P.tinta; ctx.lineWidth = R * 0.07; ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.bezierCurveTo(
        cx + Math.cos(a) * R * 0.42, cy + Math.sin(a) * R * 0.14,
        cx + Math.cos(a + 0.5) * R * 0.66, cy + Math.sin(a + 0.5) * R * 0.5,
        cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9);
      ctx.stroke();
    }
    ctx.fillStyle = P.tinta2;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      ctx.lineTo(cx + Math.cos(a) * R * 0.22, cy + Math.sin(a) * R * 0.22);
      const b = a + Math.PI / 4;
      ctx.lineTo(cx + Math.cos(b) * R * 0.34, cy + Math.sin(b) * R * 0.34);
    }
    ctx.closePath(); ctx.fill();
  },
  rombe(ctx, cx, cy, R, P) {
    ctx.strokeStyle = P.tinta; ctx.lineWidth = R * 0.06;
    ctx.beginPath();
    ctx.moveTo(cx, cy - R * 0.86); ctx.lineTo(cx + R * 0.86, cy);
    ctx.lineTo(cx, cy + R * 0.86); ctx.lineTo(cx - R * 0.86, cy); ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = P.tinta2; ctx.lineWidth = R * 0.05;
    ctx.beginPath();
    ctx.moveTo(cx, cy - R * 0.46); ctx.lineTo(cx + R * 0.46, cy);
    ctx.lineTo(cx, cy + R * 0.46); ctx.lineTo(cx - R * 0.46, cy); ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = P.tinta;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      ctx.beginPath(); ctx.arc(cx + dx * R * 0.62, cy + dy * R * 0.62, R * 0.06, 0, 7); ctx.fill();
    }
  },
  espiga(ctx, cx, cy, R, P) {
    ctx.strokeStyle = P.tinta; ctx.lineWidth = R * 0.05; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy + R * 0.8); ctx.lineTo(cx, cy - R * 0.7); ctx.stroke();
    for (let k = 0; k < 5; k++) {
      const y = cy + R * 0.5 - k * R * 0.29;
      const a = R * (0.42 - k * 0.05);
      ctx.beginPath(); ctx.moveTo(cx, y);
      ctx.quadraticCurveTo(cx - a * 0.7, y - a * 0.4, cx - a, y - a * 0.85); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, y);
      ctx.quadraticCurveTo(cx + a * 0.7, y - a * 0.4, cx + a, y - a * 0.85); ctx.stroke();
    }
    ctx.strokeStyle = P.tinta2; ctx.lineWidth = R * 0.04;
    ctx.beginPath(); ctx.moveTo(cx - R * 0.5, cy + R * 0.72); ctx.quadraticCurveTo(cx, cy + R * 0.98, cx + R * 0.5, cy + R * 0.72); ctx.stroke();
  },
  ocell(ctx, cx, cy, R, P) {
    // El socarrat: un ocell ingenu, de traç gruixut i poques plomes.
    ctx.strokeStyle = P.tinta; ctx.lineWidth = R * 0.075; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.5, cy + R * 0.18);
    ctx.quadraticCurveTo(cx - R * 0.1, cy + R * 0.5, cx + R * 0.4, cy + R * 0.22);
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy - R * 0.08, R * 0.36, R * 0.26, -0.25, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + R * 0.34, cy - R * 0.34, R * 0.19, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + R * 0.51, cy - R * 0.36); ctx.lineTo(cx + R * 0.66, cy - R * 0.28);
    ctx.lineTo(cx + R * 0.51, cy - R * 0.22); ctx.closePath(); ctx.fillStyle = P.tinta; ctx.fill();
    ctx.beginPath(); ctx.arc(cx + R * 0.40, cy - R * 0.40, R * 0.035, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - R * 0.34, cy + R * 0.02); ctx.quadraticCurveTo(cx - R * 0.66, cy - R * 0.1, cx - R * 0.74, cy + R * 0.16); ctx.stroke();
  },
  jute(ctx, cx, cy, R, P) {
    ctx.strokeStyle = P.tinta; ctx.lineWidth = R * 0.05; ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const y = cy - R * 0.3 + k * R * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.8, y);
      ctx.bezierCurveTo(cx - R * 0.3, y - R * 0.16, cx + R * 0.3, y + R * 0.16, cx + R * 0.8, y);
      ctx.stroke();
    }
    ctx.strokeStyle = P.tinta2; ctx.lineWidth = R * 0.035;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.moveTo(cx - R * 0.7 + k * R * 0.46, cy - R * 0.5);
      ctx.lineTo(cx - R * 0.62 + k * R * 0.46, cy + R * 0.5); ctx.stroke();
    }
  },
  engranatge(ctx, cx, cy, R, P) {
    ctx.strokeStyle = P.tinta; ctx.lineWidth = R * 0.075;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.52, 0, 7); ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.52, cy + Math.sin(a) * R * 0.52);
      ctx.lineTo(cx + Math.cos(a) * R * 0.84, cy + Math.sin(a) * R * 0.84);
      ctx.stroke();
    }
    ctx.fillStyle = P.tinta2;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.16, 0, 7); ctx.fill();
  },
  llamborda(ctx, cx, cy, R, P, r) {
    for (let k = 0; k < 7; k++) {
      const a = r() * 7; const d = r() * R * 0.62;
      const rr = R * (0.10 + r() * 0.10);
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr, 0, 7);
      ctx.fillStyle = mescla(P.fons, k % 2 ? P.tinta : P.tinta2, 0.10 + r() * 0.12);
      ctx.fill();
    }
  },
  brasa(ctx, cx, cy, R, P, r) {
    for (let k = 0; k < 5; k++) {
      const a = r() * 7; const d = r() * R * 0.55;
      const rr = R * (0.12 + r() * 0.16);
      const g = ctx.createRadialGradient(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0,
        cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr);
      g.addColorStop(0, mescla(P.tinta, P.tinta2, 0.7));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr, 0, 7); ctx.fill();
    }
  },
};

/* ─────────────────────────── el sòl ─────────────────────────── */

/**
 * Pinta el sòl d'una sala. `RAJOLES` = rajoles per costat (4 → 256 px cadascuna
 * en una textura de 1024²); la textura es repetix una volta per casella de sòl.
 *
 * @param {string} tipus clau de `PALETES` (o `monstres` / `herois` / `passadis`)
 * @param {object} [opcions] `{ mida = 1024, rajoles = 4, llavor = 1 }`
 * @returns {HTMLCanvasElement|null}
 */
export function crearSolSala(tipus, { mida = 1024, rajoles = 4, llavor = 1 } = {}) {
  const P = PALETES[tipus] ?? PALETES_BANDOL[tipus];
  if (!P) return null;
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(llavor + tipus.length * 131);
  const costat = mida / rajoles;
  const junta = Math.max(2, Math.round(mida / 340));
  const motiu = MOTIUS[P.motiu] ?? MOTIUS.estrella;

  // 1 · el fons, amb dos tons alterns i una mica d'envelliment per rajola
  for (let j = 0; j < rajoles; j++) {
    for (let i = 0; i < rajoles; i++) {
      const x = i * costat; const y = j * costat;
      const clar = tipus === 'monstres' ? r() < 0.55 : (i + j) % 2 === 0;
      const to = clar ? P.fons : P.fons2;
      ctx.fillStyle = to;
      ctx.fillRect(x, y, costat, costat);
      // vel de calç i pèrdua de to cap als cantons
      const g = ctx.createRadialGradient(x + costat * 0.5, y + costat * 0.5, costat * 0.12,
        x + costat * 0.5, y + costat * 0.5, costat * 0.86);
      g.addColorStop(0, 'rgba(255,255,255,0.05)');
      g.addColorStop(0.62, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.10)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, costat, costat);
    }
  }

  // 2 · el motiu de cada rajola
  for (let j = 0; j < rajoles; j++) {
    for (let i = 0; i < rajoles; i++) {
      const cx = i * costat + costat / 2; const cy = j * costat + costat / 2;
      ctx.save();
      ctx.globalAlpha = tipus === 'monstres' ? 0.12 + r() * 0.36 : 0.86 + r() * 0.14;          // cap rajola és igual d'intensa
      if (P.motiu !== 'brasa') {
        motiu(ctx, cx, cy, costat * 0.38, P, r);
      } else {
        motiu(ctx, cx, cy, costat * 0.44, P, r);
      }
      // sanefa: quatre cantonades, com les rajoles de San Vicent
      if (P.motiu === 'estrella' || P.motiu === 'arabesc' || P.motiu === 'rombe') {
        ctx.strokeStyle = mescla(P.tinta2, P.fons, 0.25);
        ctx.lineWidth = Math.max(1.6, costat * 0.012);
        const m = costat * 0.10; const l = costat * 0.13;
        for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const x0 = i * costat + (sx ? costat - m : m);
          const y0 = j * costat + (sy ? costat - m : m);
          ctx.beginPath();
          ctx.moveTo(x0 + (sx ? -l : l), y0);
          ctx.lineTo(x0, y0);
          ctx.lineTo(x0, y0 + (sy ? -l : l));
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  // 3 · les juntes, gastades
  for (let k = 0; k <= rajoles; k++) {
    const p = k * costat;
    juntaGastada(ctx, p, 0, p, mida, P.junta, junta, r);
    juntaGastada(ctx, 0, p, mida, p, P.junta, junta, r);
  }

  // 4 · escantellats i una rajola trencada de tant en tant (mai al mateix lloc
  //     en cada repetició: la textura en té prou amb 3 o 4)
  const trencar = [0.22, 0.48, 0.71, 0.9];
  for (const t of trencar) {
    if (r() > 0.55) continue;
    const x = costat * (Math.floor(r() * rajoles) + t * 0.6);
    const y = costat * (Math.floor(r() * rajoles) + t * 0.5);
    ctx.strokeStyle = mescla(P.junta, '#000000', 0.25);
    ctx.lineWidth = Math.max(1.2, mida / 700);
    ctx.beginPath();
    ctx.moveTo(x, y);
    let px = x; let py = y;
    for (let k = 0; k < 4; k++) {
      px += (r() - 0.5) * costat * 0.34; py += (r() - 0.5) * costat * 0.34;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 5 · el gra fi, que és el que fa que no semble un vector
  gra(ctx, mida, mida, llavor + 7, tipus === 'perola' ? 7.5 : 5.2);
  return c;
}

/* ─────────────────────────── el sòcol ─────────────────────────── */

/**
 * Sòcol de rajola per a la paret d'una sala: 1024 × 256, es repetix en horitzontal.
 * Dos rengles de rajola xicoteta, una faixa del color de la sala i la línia de
 * dalt, que és el que fa que la paret semble una paret i no un pla.
 */
export function crearSocol(tipus, { ample = 1024, alt = 256, llavor = 1 } = {}) {
  const P = PALETES[tipus] ?? PALETES_BANDOL[tipus] ?? PALETES.raco;
  const doc = typeof document !== 'undefined' ? document : null;
  if (!doc?.createElement) return null;
  const c = doc.createElement('canvas');
  c.width = ample; c.height = alt;
  const ctx = c.getContext('2d');
  const r = rng(llavor + 313);

  ctx.fillStyle = P.fons; ctx.fillRect(0, 0, ample, alt);
  const n = 8; const w = ample / n; const h = alt * 0.42;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 2; k++) {
      const x = i * w; const y = alt * 0.18 + k * h;
      ctx.fillStyle = (i + k) % 2 ? P.fons : P.fons2;
      ctx.fillRect(x, y, w, h);
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = P.tinta; ctx.lineWidth = Math.max(2, w * 0.035);
      const cx = x + w / 2; const cy = y + h / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.22); ctx.lineTo(cx + w * 0.16, cy);
      ctx.lineTo(cx, cy + h * 0.22); ctx.lineTo(cx - w * 0.16, cy); ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }
  // juntes
  for (let i = 0; i <= n; i++) juntaGastada(ctx, i * w, 0, i * w, alt, P.junta, 2.2, r);
  juntaGastada(ctx, 0, alt * 0.18, ample, alt * 0.18, P.junta, 2.4, r);
  juntaGastada(ctx, 0, alt * 0.18 + h, ample, alt * 0.18 + h, P.junta, 2.4, r);
  juntaGastada(ctx, 0, alt * 0.18 + 2 * h, ample, alt * 0.18 + 2 * h, P.junta, 2.4, r);
  // remat de dalt: la faixa fosca que separa la paret del sòcol
  ctx.fillStyle = mescla(P.vora, '#000000', 0.15);
  ctx.fillRect(0, 0, ample, Math.max(6, alt * 0.11));
  ctx.fillStyle = mescla(P.vora, '#ffffff', 0.10);
  ctx.fillRect(0, alt - Math.max(10, alt * 0.14), ample, Math.max(10, alt * 0.14));
  gra(ctx, ample, alt, llavor + 21, 4.5);
  return c;
}

/* ─────────────────────────── el passadís ─────────────────────────── */

/** Rajola trencada dels passadissos: fragments de rajola vella entre morter. */
export function crearPassadis({ mida = 1024, llavor = 3 } = {}) {
  const c = llenç(mida);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const P = PALETES_BANDOL.passadis;
  const r = rng(llavor + 71);

  ctx.fillStyle = '#3f3c42'; ctx.fillRect(0, 0, mida, mida);   // morter
  const n = 8; const pas = mida / n;
  for (let j = -1; j <= n; j++) {
    for (let i = -1; i <= n; i++) {
      if (r() < 0.12) continue;                                  // forat
      const cx = i * pas + pas / 2 + (r() - 0.5) * pas * 0.3;
      const cy = j * pas + pas / 2 + (r() - 0.5) * pas * 0.3;
      const w = pas * (0.64 + r() * 0.48);
      const h = pas * (0.48 + r() * 0.50);
      const rot = (r() - 0.5) * 0.7;
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(rot);
      const pedra = r() < 0.5 ? P.fons : P.fons2;
      const to = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      to.addColorStop(0, mescla(pedra, '#e6caaa', 0.14));
      to.addColorStop(1, mescla(pedra, '#322839', 0.6));
      ctx.fillStyle = to;
      ctx.beginPath();
      const punts = 5;
      for (let k = 0; k < punts; k++) {
        const a = (k / punts) * Math.PI * 2;
        const rr = 0.5 + (r() - 0.5) * 0.22;
        const x = Math.cos(a) * w * rr; const y = Math.sin(a) * h * rr;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill();
      // lluentor de l'esmalt: només un costat, com la rajola vella tombada
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = '#e8e6e0';
      ctx.lineWidth = Math.max(1.4, mida / 420);
      ctx.beginPath();
      ctx.moveTo(-w * 0.44, -h * 0.30);
      ctx.lineTo(w * 0.30, -h * 0.46);
      ctx.stroke();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = mescla(P.fons, P.tinta, 0.5);
      ctx.lineWidth = Math.max(1, mida / 500);
      ctx.stroke();
      ctx.restore();
    }
  }
  // pols i calç als forats
  for (let k = 0; k < 40; k++) {
    const x = r() * mida; const y = r() * mida; const rr = mida * (0.004 + r() * 0.012);
    ctx.beginPath(); ctx.arc(x, y, rr, 0, 7);
    ctx.fillStyle = `rgba(190,186,178,${0.05 + r() * 0.10})`; ctx.fill();
  }
  gra(ctx, mida, mida, llavor + 5, 6);
  return c;
}

/* ─────────────────────────── el hook per al motor ─────────────────────────── */

// Rosassa de ceràmica blava amb fulles de taronger, or i terracota.
function mosaicPerola(c) {
  const g = c.getContext('2d');
  g.save();
  g.scale(c.width / 2, c.height / 2);
  g.translate(1, 1);
  g.fillStyle = '#18243b';
  g.fillRect(-1, -1, 2, 2);
  g.strokeStyle = '#e6ab55';
  for (const r of [0.98, 0.925, 0.77, 0.74]) {
    g.lineWidth = r === 0.925 ? 0.019 : 0.009;
    g.beginPath();
    g.arc(0, 0, r, 0, 2 * Math.PI);
    g.stroke();
  }
  for (let i = 0; i < 32; i++) {
    g.rotate(Math.PI / 16);
    g.fillStyle = i % 2 ? '#36b4ab' : '#ec8848';
    g.lineWidth = 0.009;
    g.beginPath();
    g.moveTo(0.78, 0);
    g.quadraticCurveTo(0.85, -0.116, 0.91, 0);
    g.quadraticCurveTo(0.85, 0.116, 0.78, 0);
    g.fill();
    g.stroke();
    if (i % 8 === 3) {
      for (let j = -2; j <= 2; j++) {
        g.save();
        g.translate(1.04, 0);
        g.rotate(j * 0.54);
        g.fillStyle = j % 2 ? '#42b6ab' : '#ffba56';
        g.beginPath();
        g.ellipse(0.134, 0, 0.126, 0.034, 0, 0, 2 * Math.PI);
        g.fill();
        g.restore();
      }
    }
  }
  g.restore();
  gra(g, c.width, c.height, 131, 7);
}

/**
 * Post-pass damunt de l'escena: canvia el mapa dels sòls de sala per la rajola
 * pintada de 1024². Es pot cridar tantes vegades com faça falta (idempotent).
 *
 * @param {object} escena escena de Three
 * @param {object} THREE el mòdul de Three del joc
 * @param {object} [opcions] `{ repeticions = 1, guardar = new Map() }`
 * @returns {{canviats: number, tipus: string[]}}
 */
export function aplicarRajoles(escena, THREE, { repeticions = 1, mida = 1024 } = {}) {
  const out = { canviats: 0, tipus: [] };
  let malles = 0;
  if (!escena?.traverse || !THREE?.CanvasTexture) return out;
  const textures = new Map();         // una sola textura per tipus, compartida per tots els materials
  const texturaDe = (tipus) => {
    if (!textures.has(tipus)) {
      const llenç = tipus === 'passadis' ? crearPassadis({ mida }) : crearSolSala(tipus, { mida });
      if (!llenç) { textures.set(tipus, null); return null; }
      const tex = new THREE.CanvasTexture(llenç);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeticions, repeticions);
      tex.anisotropy = 4;
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      textures.set(tipus, tex);
    }
    return textures.get(tipus);
  };
  escena.traverse((obj) => {
    if (!obj.isMesh || typeof obj.name !== 'string') return;
    const m = /^sols_(sol(?:_[a-z]+)?)$/.exec(obj.name);
    if (!m) return;
    const clau = m[1];
    const tipus = clau === 'sol' ? 'passadis'
      : clau === 'sol_monstres' ? 'monstres'
        : clau === 'sol_herois' ? 'herois'
          : clau.replace(/^sol_/, '');
    const mat = obj.material;
    if (!mat || mat.userData?.r23Rajola) return;
    const tex = texturaDe(tipus);
    if (!tex) return;
    mat.map = tex;
    mat.color?.setHex(0xffffff);
    if (tipus === 'perola' && obj.isInstancedMesh && obj.count === 9) {
      // La Perola ocupa un quadrat de 3 × 3. La sanefa només envolta la sala.
      obj.computeBoundingBox();
      const centre = obj.boundingBox.getCenter(new THREE.Vector3());
      mosaicPerola(tex.image);
      mat.normalMap = null;
      mat.bumpMap = tex;
      mat.bumpScale = 0.012;
      tex.repeat.set(1 / 3, -1 / 3);
      tex.offset.set(0.5 - centre.x / 3, 0.5 + centre.z / 3);
      // Fora del cercle torna la pedra del corredor, amb la mateixa projecció.
      const exterior = texturaDe('monstres');
      if (exterior && !exterior.userData?.pintat) {
        exterior.userData ??= {};
        exterior.userData.pintat = true;
        pintarTerreny(exterior, 'lloses_cau.webp');
      }
      mat.customProgramCacheKey = () => 'mosaic-perola';
      mat.onBeforeCompile = (programa) => {
        programa.vertexShader = programa.vertexShader.replace('#include <uv_vertex>', `
          #include <uv_vertex>
          vec2 lloc = (instanceMatrix * vec4(position, 1.0)).xz;
          vMapUv = (mapTransform * vec3(lloc, 1.0)).xy;
          vBumpMapUv = vMapUv;
          posMosaic = lloc;`);
        programa.vertexShader = 'varying vec2 posMosaic;\n' + programa.vertexShader;
        programa.uniforms.llosesExterior = { value: exterior };
        programa.fragmentShader = 'varying vec2 posMosaic; uniform sampler2D llosesExterior;\n' + programa.fragmentShader
          .replace('#include <map_fragment>', `
            #include <map_fragment>
            vec2 disc = vMapUv - 0.5;
            float radi = length(disc);
            vec3 pedra = texture2D(llosesExterior, posMosaic * vec2(0.245, -0.245)).rgb;
            float ombra = 0.56 + 0.44 * smoothstep(0.497, 0.541, radi);
            vec3 empedrat = pedra * vec3(0.83, 0.61, 0.4) * ombra;
            diffuseColor.rgb = mix(diffuseColor.rgb, empedrat, smoothstep(0.493, 0.501, radi));`);
      };
    }
    if (tipus === 'monstres' || tipus === 'passadis') {
      // Un únic dibuix travessa diverses caselles sense canviar la geometria ni el recompte de crides.
      const anterior = mat.onBeforeCompile;
      mat.customProgramCacheKey = () => 'paviment-continu-r23';
      mat.onBeforeCompile = (programa, motor) => {
        anterior?.call(mat, programa, motor);
        programa.vertexShader = programa.vertexShader.replace('#include <uv_vertex>', `
          #include <uv_vertex>
          #if defined(USE_INSTANCING) && defined(USE_MAP)
            vec2 terra = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xz;
            vMapUv = terra * vec2(0.245, -0.245);
            #ifdef USE_BUMPMAP
              vBumpMapUv = vMapUv;
            #endif
          #endif`);
      };
      if (!tex.userData?.pintat) {
        tex.userData ??= {};
        tex.userData.pintat = true;
        pintarTerreny(tex, 'lloses_cau.webp');
      }
      mat.color?.setHex(tipus === 'monstres' ? 0xeacdac : 0x9ab8cd);
      mat.normalMap = null;
      mat.bumpMap = tex;
      mat.bumpScale = 0.028;
    }
    mat.roughness = tipus === 'passadis' ? 0.94 : 0.90;
    mat.metalness = 0;
    mat.emissive?.setHex(0x000000);
    mat.userData = { ...(mat.userData ?? {}), r23Rajola: true };
    mat.needsUpdate = true;
    malles++;
    if (!out.tipus.includes(tipus)) out.tipus.push(tipus);
  });
  out.canviats = malles;
  return out;
}

/* ─────────────────────────── la vora de la interfície ─────────────────────────── */

/**
 * Vora de rajola per als panells de la interfície (CSS pur, sense imatges):
 * dos rengles de rajola xicoteta i una línia de juntes, com el sòcol de casa.
 */
export const CSS = `
.fets-vora-rajola{position:relative;isolation:isolate}
.fets-vora-rajola::before{content:'';position:absolute;inset:0;pointer-events:none;
  border-radius:inherit;padding:6px;
  background:
    repeating-linear-gradient(90deg,#e7e0d1 0 6px,#2f4a6b 6px 8px,#e7e0d1 8px 14px),
    repeating-linear-gradient(0deg,#d9d0bd 0 4px,#9d947f 4px 5px);
  background-blend-mode:multiply;
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
  -webkit-mask-composite:xor;mask-composite:exclude;opacity:.85}
@media (prefers-reduced-motion:no-preference){
  .fets-vora-rajola{transition:box-shadow .2s ease}
}
`;

export const VERSIO_RAJOLES = '23.1.0';
export const LLISTA_TIPUS = Object.freeze([...Object.keys(PALETES)]);
export default { crearSolSala, crearSocol, crearPassadis, aplicarRajoles, PALETES, PALETES_BANDOL, CSS };
