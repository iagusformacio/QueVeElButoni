/**
 * vinyetes_intro.js — les vinyetes de les intros per nivell (B17)
 * ==============================================================
 * Quatre escenes per nivell, pintades amb Canvas 2D i separades en **tres capes** perquè el
 * reproductor (`src/motor/intro_nivell.js`) les puga moure a diferents velocitats (paral·laxi
 * de veritat, no una imatge que es desplaça).
 *
 *   import { pintarCapa, pintarVinyeta, NIVELLS_INTRO } from './src/art/vinyetes_intro.js';
 *   pintarCapa(canvas, { nivell: 'peniscola', vinyeta: 2, capa: 'mig' });
 *
 * **Són provisionals**, com mana B17: fons de color de cada nivell, les siluetes del poble, el
 * personatge de la fitxa i el text. Quan D03 tinga les vinyetes definitives (ja estan dibuixades
 * a `vinyetes_d03.html`), el reproductor les agafarà d'allà i estes quedaran de reserva.
 *
 * Canons respectats (O4): una sola cara per protagonista, res de violència, ningú mor, color
 * saturat només en caramels/foc/màgia/ulls.
 *
 * Propietari: CAIXA · contracte 1.1.0 · versió 17.1.0.
 * 17.1.0 (CAIXA2, B17-GEGANTS, 01/11): Tombatossals i Pasqualet redibuixats com els models 3D
 * R30-GEGANTS-v2 (llaurador amb garrot; gegant de festa amb faldó). La resta, igual que la 17.0.0.
 */

export const VERSIO_VINYETES_INTRO = '17.1.0';

/** Els quatre nivells, en orde (0–3). */
export const NIVELLS_INTRO = Object.freeze(['morella', 'peniscola', 'castello', 'vilareal']);

/**
 * Paleta de cada nivell: cel de nit, terres, pedra i un toc de color propi.
 * Res de saturació forta fora dels caramels i les llums.
 */
export const PALETA_INTRO = Object.freeze({
  morella: {
    cel0: '#0b1020', cel1: '#28324e', cel2: '#5a5570',
    terra0: '#2a2118', terra1: '#4a3a29', pedra: '#8d8272', pedraFosca: '#5a5148',
    toc: '#d9a441', nom: 'Morella',
  },
  peniscola: {
    cel0: '#071524', cel1: '#1d3a52', cel2: '#6b7f8c',
    terra0: '#1d2a30', terra1: '#324a52', pedra: '#a49c8c', pedraFosca: '#5f6a6e',
    mar0: '#123a4a', mar1: '#1e5b6e', toc: '#e0c070', nom: 'Peníscola',
  },
  castello: {
    cel0: '#150d16', cel1: '#3a2030', cel2: '#8a5a3c',
    terra0: '#241a14', terra1: '#463024', pedra: '#8a7a68', pedraFosca: '#57483c',
    toc: '#e0702a', nom: 'Castelló',
  },
  vilareal: {
    cel0: '#0a1018', cel1: '#22303e', cel2: '#6a6a72',
    terra0: '#231d18', terra1: '#3e332a', pedra: '#9a9284', pedraFosca: '#5e564c',
    toc: '#c8452c', nom: 'Vila-real',
  },
});

/* ───────────────────────────── auxiliars ───────────────────────────── */

const TAU = Math.PI * 2;

function degradat(g, x0, y0, x1, y1, c0, c1) {
  const d = g.createLinearGradient(x0, y0, x1, y1);
  d.addColorStop(0, c0); d.addColorStop(1, c1);
  return d;
}


/**
 * Un cos dempeus: cames, tors i braços. És el que fa que una figura no semble una columna.
 *
 * Totes les mides d'eixa funció van en **fracció de l'alçada** (`alt`) i es convertixen a píxels
 * ací dins: la primera versió les usava tal qual i les cames feien 0,2 px (figures de filferro).
 *
 * @returns {{capY:number, espatllaY:number, malucY:number, espatlla:number, maluc:number}}
 */
export function cos(g, x, base, alt, color, { espatlla = 0.30, maluc = 0.20, gruix = 0.055 } = {}) {
  const E = alt * espatlla;        // mig ample d'espatlles, en píxels
  const M = alt * maluc;           // mig ample de maluc
  const GR = alt * gruix;          // gruix del braç
  const malucY = base - alt * 0.44;
  const espatllaY = base - alt * 0.80;
  const capY = base - alt * 0.895;
  g.fillStyle = color;
  // cames (una mica obertes, amb peu)
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + s * M * 0.86, malucY);
    g.lineTo(x + s * M * 1.16, base);
    g.lineTo(x + s * M * 0.34, base);
    g.lineTo(x + s * M * 0.16, malucY);
    g.closePath(); g.fill();
    g.beginPath();
    g.ellipse(x + s * M * 0.76, base, M * 0.36, alt * 0.016, 0, 0, TAU); g.fill();
  }
  // tors (espatlles amples, cintura estreta)
  g.beginPath();
  g.moveTo(x - M, malucY + alt * 0.01);
  g.quadraticCurveTo(x - M * 1.10, (malucY + espatllaY) / 2, x - E, espatllaY);
  g.quadraticCurveTo(x, espatllaY - alt * 0.030, x + E, espatllaY);
  g.quadraticCurveTo(x + M * 1.10, (malucY + espatllaY) / 2, x + M, malucY + alt * 0.01);
  g.closePath(); g.fill();
  // coll
  g.fillRect(x - E * 0.20, espatllaY - alt * 0.05, E * 0.40, alt * 0.06);
  // braços
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + s * E * 0.92, espatllaY + alt * 0.005);
    g.lineTo(x + s * (E + GR), espatllaY + alt * 0.02);
    g.lineTo(x + s * (M * 1.24), malucY + alt * 0.10);
    g.lineTo(x + s * (M * 0.96), malucY + alt * 0.13);
    g.closePath(); g.fill();
    // mà
    g.beginPath(); g.arc(x + s * M * 1.10, malucY + alt * 0.115, alt * 0.030, 0, TAU); g.fill();
  }
  return { capY, espatllaY, malucY, espatlla: E, maluc: M };
}

/** Una silueta de casal/paret amb merlets, vora de muralla o teulada. */
function merlets(g, x, y, ample, alt, pas, color) {
  g.fillStyle = color;
  g.fillRect(x, y, ample, alt);
  const n = Math.floor(ample / pas);
  for (let i = 0; i < n; i += 2) g.fillRect(x + i * pas, y - pas * 0.7, pas, pas * 0.7);
}

/** Una torre: tronc + teulada cònica o merlets. */
function torre(g, x, base, ample, alt, color, teulada) {
  g.fillStyle = color;
  g.fillRect(x - ample / 2, base - alt, ample, alt);
  if (teulada === 'con') {
    g.beginPath();
    g.moveTo(x - ample * 0.72, base - alt);
    g.lineTo(x, base - alt - ample * 1.35);
    g.lineTo(x + ample * 0.72, base - alt);
    g.closePath(); g.fill();
  } else {
    const pas = ample / 4;
    for (let i = 0; i < 4; i += 2) g.fillRect(x - ample / 2 + i * pas, base - alt - pas * 0.8, pas, pas * 0.8);
  }
}

/** Un xiquet vestit de monstre (els invasors són xiquets disfressats, mai monstres de veritat). */
function xiquet(g, x, base, alt, color, capa) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, base - alt * 0.42, alt * 0.24, alt * 0.40, 0, 0, TAU);   // cos
  g.fill();
  g.beginPath(); g.arc(x, base - alt * 0.86, alt * 0.19, 0, TAU); g.fill(); // cap
  if (capa) {                                                            // capa/mocador
    g.fillStyle = capa;
    g.beginPath();
    g.moveTo(x - alt * 0.26, base - alt * 0.66);
    g.lineTo(x + alt * 0.26, base - alt * 0.66);
    g.lineTo(x + alt * 0.18, base - alt * 0.12);
    g.lineTo(x - alt * 0.18, base - alt * 0.12);
    g.closePath(); g.fill();
  }
}

/**
 * El Butoni canònic: pera peluda marró, banyes corbes d'os, ulls daurats.
 * La mateixa cara que la fitxa (O4: una sola cara per protagonista).
 */
export function butoni(g, x, base, alt) {
  const w = alt * 0.52;
  // cos: pera
  g.fillStyle = '#6b4a2e';
  g.beginPath();
  g.moveTo(x, base - alt);
  g.bezierCurveTo(x + w * 0.62, base - alt * 0.92, x + w, base - alt * 0.52, x + w * 0.72, base - alt * 0.16);
  g.bezierCurveTo(x + w * 0.46, base, x - w * 0.46, base, x - w * 0.72, base - alt * 0.16);
  g.bezierCurveTo(x - w, base - alt * 0.52, x - w * 0.62, base - alt * 0.92, x, base - alt);
  g.closePath(); g.fill();
  // pèl: pues curtes a la vora
  g.strokeStyle = '#8a6440'; g.lineWidth = Math.max(1, alt * 0.012);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    const px = x + Math.cos(a) * w * 0.72;
    const py = base - alt * 0.54 + Math.sin(a) * alt * 0.42;
    g.beginPath(); g.moveTo(px, py);
    g.lineTo(px + Math.cos(a) * alt * 0.05, py + Math.sin(a) * alt * 0.05);
    g.stroke();
  }
  // banyes d'os
  g.fillStyle = '#e7dcc2';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + s * w * 0.34, base - alt * 0.92);
    g.quadraticCurveTo(x + s * w * 0.78, base - alt * 1.10, x + s * w * 0.56, base - alt * 1.22);
    g.quadraticCurveTo(x + s * w * 0.50, base - alt * 1.04, x + s * w * 0.20, base - alt * 0.95);
    g.closePath(); g.fill();
  }
  // ulls daurats
  for (const s of [-1, 1]) {
    g.fillStyle = '#f6c96a';
    g.beginPath(); g.ellipse(x + s * w * 0.30, base - alt * 0.66, alt * 0.075, alt * 0.062, 0, 0, TAU); g.fill();
    g.fillStyle = '#1a1208';
    g.beginPath(); g.ellipse(x + s * w * 0.30, base - alt * 0.66, alt * 0.028, alt * 0.040, 0, 0, TAU); g.fill();
  }
  // boqueta
  g.strokeStyle = '#2a1a10'; g.lineWidth = Math.max(1, alt * 0.014);
  g.beginPath(); g.arc(x, base - alt * 0.52, alt * 0.10, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
}

/** El Papa Luna: mitra, capa, barba. (estàtua de pedra o alçat, mateixa cara) */
export function papaLuna(g, x, base, alt, ctxBase = '#8d8272') {
  const w = alt * 0.40;
  const rostre = ctxBase;
  const { capY } = cos(g, x, base, alt, '#b8b0a0');
  // capa: muscles amples i caiguda recta fins als peus
  g.fillStyle = '#cfc6b2';
  g.beginPath();
  g.moveTo(x - w * 0.62, base - alt * 0.80);
  g.quadraticCurveTo(x - w * 1.02, base - alt * 0.62, x - w * 0.94, base - alt * 0.03);
  g.lineTo(x + w * 0.94, base - alt * 0.03);
  g.quadraticCurveTo(x + w * 1.02, base - alt * 0.62, x + w * 0.62, base - alt * 0.80);
  g.closePath(); g.fill();
  // l'obertura de la capa: es veu la roba de davall
  g.fillStyle = '#b3a892';
  g.beginPath();
  g.moveTo(x - w * 0.12, base - alt * 0.78);
  g.lineTo(x + w * 0.12, base - alt * 0.78);
  g.lineTo(x + w * 0.16, base - alt * 0.06);
  g.lineTo(x - w * 0.16, base - alt * 0.06);
  g.closePath(); g.fill();
  // rostre i barba
  g.fillStyle = rostre;
  g.beginPath(); g.ellipse(x, base - alt * 0.885, alt * 0.115, alt * 0.13, 0, 0, TAU); g.fill();
  g.fillStyle = '#d9d2c0';
  g.beginPath();
  g.moveTo(x - alt * 0.105, base - alt * 0.87);
  g.quadraticCurveTo(x - alt * 0.02, base - alt * 0.60, x + alt * 0.105, base - alt * 0.87);
  g.quadraticCurveTo(x, base - alt * 0.80, x - alt * 0.105, base - alt * 0.87);
  g.closePath(); g.fill();
  // mitra
  g.fillStyle = '#e8dcc0';
  g.beginPath();
  g.moveTo(x - alt * 0.125, base - alt * 0.985);
  g.quadraticCurveTo(x - alt * 0.055, base - alt * 1.14, x, base - alt * 1.19);
  g.quadraticCurveTo(x + alt * 0.055, base - alt * 1.14, x + alt * 0.125, base - alt * 0.985);
  g.closePath(); g.fill();
  g.strokeStyle = '#c8a34a'; g.lineWidth = Math.max(1, alt * 0.014);
  g.beginPath(); g.moveTo(x, base - alt * 0.99); g.lineTo(x, base - alt * 1.17); g.stroke();
  g.fillStyle = '#c8a34a';
  g.beginPath(); g.arc(x, base - alt * 1.20, alt * 0.016, 0, TAU); g.fill();
  // ulls
  g.fillStyle = '#2a2418';
  for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * alt * 0.048, base - alt * 0.90, alt * 0.017, 0, TAU); g.fill(); }
  // barba blanca i celles (el gest tossut)
  g.strokeStyle = '#e8e2d4'; g.lineWidth = Math.max(1, alt * 0.012);
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(x + s * alt * 0.018, base - alt * 0.925); g.lineTo(x + s * alt * 0.078, base - alt * 0.938); g.stroke();
  }
  return capY;
}

/**
 * Tombatossals (R30-GEGANTS-v2): el gegant bonàs de Castelló, llaurador de la Plana.
 * Mocador roig nugat al clatell, barba curta, nas gros, camisa arromangada, armilla amb botons de
 * llautó, faixa, saragüells, espardenyes de careta, manta morellana en bandolera i garrot de soca
 * (un bastó: mai pega). Colors i trets del model 3D `criatures/tombatossals.js` v2.0.0.
 */
export function tombatossals(g, x, base, alt) {
  const C = {
    pell: '#d2a07a', pellFosca: '#bf8a64', camisa: '#ebe3d1', plec: '#d6ccb6', saraguells: '#ddd4bf',
    mitja: '#e8e2d3', armilla: '#5a3b26', llauto: '#c9a24a', faixa: '#4b2f55', mocador: '#a4493b',
    mocadorFosc: '#83392f', manta: '#b3533c', manta2: '#5f6b3a', mantaClara: '#d8c7a0', careta: '#2d3543',
    espart: '#c6a875', garrot: '#7a5333', garrotFosc: '#5a3c25', barba: '#4a3424', galta: 'rgba(217,138,122,0.55)',
  };
  const X = (f) => x + alt * f;
  const Y = (f) => base - alt * f;
  const L = (f) => Math.max(1, alt * f);
  const el = (cx, cy, rx, ry, color, rot = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, TAU); g.fill(); };
  const poli = (punts, color) => {
    g.fillStyle = color; g.beginPath();
    punts.forEach(([px, py], i) => (i ? g.lineTo(X(px), Y(py)) : g.moveTo(X(px), Y(py))));
    g.closePath(); g.fill();
  };

  // el garrot de soca, plantat a terra a la seua dreta (a l'esquerra de qui mira)
  // (1,50 m de 2,42: el pom queda a l'altura del pit, com al model 3D)
  const gx = -0.352;
  poli([[gx - 0.016, 0], [gx + 0.016, 0], [gx + 0.021, 0.64], [gx - 0.021, 0.64]], C.garrot);
  el(X(gx), Y(0.655), alt * 0.046, alt * 0.04, C.garrot);
  el(X(gx + 0.012), Y(0.665), alt * 0.016, alt * 0.012, C.garrotFosc);          // nus de la soca
  el(X(gx - 0.004), Y(0.56), alt * 0.007, alt * 0.012, C.garrotFosc);
  el(X(gx + 0.004), Y(0.26), alt * 0.006, alt * 0.011, C.garrotFosc);

  // espardenyes de careta i mitges
  for (const s of [-1, 1]) {
    el(X(s * 0.088), Y(0.014), alt * 0.062, alt * 0.017, C.espart);
    el(X(s * 0.088), Y(0.024), alt * 0.046, alt * 0.013, C.careta);
    poli([[s * 0.058, 0.03], [s * 0.118, 0.03], [s * 0.125, 0.235], [s * 0.050, 0.235]], C.mitja);
    g.strokeStyle = C.careta; g.lineWidth = L(0.006);                        // les cintes
    g.beginPath(); g.moveTo(X(s * 0.06), Y(0.035)); g.lineTo(X(s * 0.116), Y(0.075)); g.stroke();
    g.beginPath(); g.moveTo(X(s * 0.116), Y(0.035)); g.lineTo(X(s * 0.06), Y(0.075)); g.stroke();
  }

  // saragüells amples, nugats davall del genoll
  for (const s of [-1, 1]) {
    g.fillStyle = C.saraguells; g.beginPath();
    g.moveTo(X(s * 0.205), Y(0.47));
    g.quadraticCurveTo(X(s * 0.215), Y(0.33), X(s * 0.150), Y(0.215));
    g.lineTo(X(s * 0.035), Y(0.215));
    g.quadraticCurveTo(X(s * 0.012), Y(0.30), X(0), Y(0.36));
    g.lineTo(X(0), Y(0.47)); g.closePath(); g.fill();
    g.fillStyle = C.plec; g.fillRect(X(s > 0 ? 0.045 : -0.155), Y(0.235), alt * 0.11, alt * 0.02);
  }

  // braços: mànega de camisa fins al colze, avantbraç nu
  for (const s of [-1, 1]) {
    poli([[s * 0.215, 0.79], [s * 0.285, 0.765], [s * 0.315, 0.60], [s * 0.255, 0.585]], C.camisa);
    poli([[s * 0.255, 0.60], [s * 0.318, 0.615], [s * 0.322, 0.585], [s * 0.252, 0.572]], C.plec);
    poli([[s * 0.262, 0.585], [s * 0.316, 0.59], [s * 0.326, 0.475], [s * 0.282, 0.47]], C.pell);
  }

  // tors amb panxa: camisa, armilla oberta i botons de llautó
  g.fillStyle = C.camisa; g.beginPath();
  g.moveTo(X(-0.19), Y(0.50));
  g.quadraticCurveTo(X(-0.255), Y(0.64), X(-0.225), Y(0.79));
  g.quadraticCurveTo(X(0), Y(0.825), X(0.225), Y(0.79));
  g.quadraticCurveTo(X(0.255), Y(0.64), X(0.19), Y(0.50));
  g.closePath(); g.fill();
  for (const s of [-1, 1]) {
    g.fillStyle = C.armilla; g.beginPath();
    g.moveTo(X(s * 0.225), Y(0.79));
    g.quadraticCurveTo(X(s * 0.255), Y(0.64), X(s * 0.19), Y(0.50));
    g.lineTo(X(s * 0.06), Y(0.50));
    g.lineTo(X(s * 0.045), Y(0.66));
    g.lineTo(X(s * 0.085), Y(0.805));
    g.closePath(); g.fill();
    for (const f of [0.56, 0.61, 0.66]) el(X(s * 0.072), Y(f), alt * 0.009, alt * 0.009, C.llauto);
  }

  // la manta morellana en bandolera, de l'espatla dreta al maluc esquerre
  g.save();
  g.translate(X(0), Y(0.645));
  g.rotate(-0.62);
  g.fillStyle = C.manta; g.fillRect(-alt * 0.25, -alt * 0.036, alt * 0.50, alt * 0.072);
  g.fillStyle = C.manta2; g.fillRect(-alt * 0.25, -alt * 0.020, alt * 0.50, alt * 0.012);
  g.fillStyle = C.mantaClara; g.fillRect(-alt * 0.25, alt * 0.008, alt * 0.50, alt * 0.007);
  g.fillStyle = C.manta2; g.fillRect(-alt * 0.25, alt * 0.022, alt * 0.50, alt * 0.006);
  g.restore();

  // la faixa, amb el cap penjant al costat
  g.fillStyle = C.faixa; g.beginPath();
  g.moveTo(X(-0.205), Y(0.525));
  g.quadraticCurveTo(X(0), Y(0.545), X(0.205), Y(0.525));
  g.lineTo(X(0.21), Y(0.455));
  g.quadraticCurveTo(X(0), Y(0.435), X(-0.21), Y(0.455));
  g.closePath(); g.fill();
  poli([[0.15, 0.47], [0.20, 0.465], [0.215, 0.37], [0.175, 0.365]], C.faixa);

  // mans (la dreta agafa el garrot)
  el(X(-0.322), Y(0.455), alt * 0.038, alt * 0.034, C.pell);
  el(X(0.305), Y(0.452), alt * 0.036, alt * 0.034, C.pell);
  poli([[-0.356, 0.47], [-0.29, 0.47], [-0.29, 0.452], [-0.356, 0.452]], C.pellFosca);   // els dits sobre el garrot

  // coll i cap gran
  g.fillStyle = C.pell; g.fillRect(X(-0.055), Y(0.835), alt * 0.11, alt * 0.05);
  for (const s of [-1, 1]) el(X(s * 0.112), Y(0.878), alt * 0.024, alt * 0.038, C.pellFosca);   // orelles lliures
  el(X(0), Y(0.885), alt * 0.112, alt * 0.118, C.pell);

  // barba curta (cobrix la barbeta) amb el somriure dins
  g.fillStyle = C.barba; g.beginPath();
  g.moveTo(X(-0.108), Y(0.885));
  g.quadraticCurveTo(X(-0.115), Y(0.775), X(0), Y(0.758));
  g.quadraticCurveTo(X(0.115), Y(0.775), X(0.108), Y(0.885));
  g.quadraticCurveTo(X(0.085), Y(0.835), X(0.04), Y(0.842));
  g.quadraticCurveTo(X(0), Y(0.852), X(-0.04), Y(0.842));
  g.quadraticCurveTo(X(-0.085), Y(0.835), X(-0.108), Y(0.885));
  g.closePath(); g.fill();
  g.strokeStyle = '#2c1d14'; g.lineWidth = L(0.007);
  g.beginPath(); g.arc(X(0), Y(0.842), alt * 0.03, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke();

  // nas gros, galtes i ulls bonassos
  el(X(-0.068), Y(0.858), alt * 0.024, alt * 0.019, C.galta);
  el(X(0.068), Y(0.858), alt * 0.024, alt * 0.019, C.galta);
  el(X(0), Y(0.868), alt * 0.031, alt * 0.033, C.pellFosca);
  for (const s of [-1, 1]) {
    el(X(s * 0.043), Y(0.893), alt * 0.012, alt * 0.013, '#2a1c14');
    el(X(s * 0.043 + 0.004), Y(0.897), alt * 0.004, alt * 0.004, 'rgba(255,255,255,0.8)');
    g.strokeStyle = C.barba; g.lineWidth = L(0.011);
    g.beginPath(); g.moveTo(X(s * 0.018), Y(0.913)); g.quadraticCurveTo(X(s * 0.045), Y(0.925), X(s * 0.072), Y(0.912)); g.stroke();
  }

  // el mocador roig: tapa el cap, deixa les orelles fora i es nuga al clatell
  g.fillStyle = C.mocador; g.beginPath();
  g.moveTo(X(-0.116), Y(0.905));
  g.quadraticCurveTo(X(-0.12), Y(1.012), X(0), Y(1.012));
  g.quadraticCurveTo(X(0.12), Y(1.012), X(0.116), Y(0.905));
  g.quadraticCurveTo(X(0), Y(0.945), X(-0.116), Y(0.905));
  g.closePath(); g.fill();
  g.strokeStyle = C.mocadorFosc; g.lineWidth = L(0.012);
  g.beginPath(); g.moveTo(X(-0.114), Y(0.912)); g.quadraticCurveTo(X(0), Y(0.952), X(0.114), Y(0.912)); g.stroke();
  poli([[0.105, 0.95], [0.185, 0.985], [0.17, 0.935]], C.mocador);           // les puntes del nuc
  poli([[0.105, 0.935], [0.175, 0.905], [0.150, 0.885]], C.mocadorFosc);
  el(X(0.112), Y(0.94), alt * 0.016, alt * 0.016, C.mocadorFosc);

  return { espatllaY: Y(0.78), malucY: Y(0.47) };
}

/**
 * Pasqualet (R30-GEGANTS-v2): el gegant de festa de Vila-real, com el de la Colla Gegantera.
 * Cap gran de cartó-pedra (jove, afaitat, cabell curt fosc, galtes pintades), brusa gris blavosa
 * amb coll blanc i botons, faixa roja amb la punta a l'esquerra, plec daurat a la mà esquerra i el
 * faldó negre fins a terra, amb plecs i reixeta, davall del qual només es veuen les espardenyes del
 * portador. Colors i trets del model 3D `criatures/pasqualet.js` v2.0.0.
 */
export function pasqualet(g, x, base, alt) {
  const C = {
    cara: '#e2b896', caraFosca: '#cfa07c', cabell: '#2a1f19', brusa: '#5f6b7d', brusaFosca: '#4f5a6b',
    coll: '#eee8dc', faixa: '#a3352c', faixaFosca: '#82291f', plec: '#d9b45a', plecFosc: '#a8873a',
    faldo: '#2a2b31', faldoPlec: '#1c1d22', vora: '#55575f', reixeta: '#0b0b0e', barres: '#5a5c66',
    espardenya: '#ece6d8', espart: '#c9ad7a', galta: 'rgba(217,138,122,0.70)', llavi: '#a3352c',
  };
  const X = (f) => x + alt * f;
  const Y = (f) => base - alt * f;
  const L = (f) => Math.max(1, alt * f);
  const el = (cx, cy, rx, ry, color, rot = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, TAU); g.fill(); };
  const poli = (punts, color) => {
    g.fillStyle = color; g.beginPath();
    punts.forEach(([px, py], i) => (i ? g.lineTo(X(px), Y(py)) : g.moveTo(X(px), Y(py))));
    g.closePath(); g.fill();
  };

  // les espardenyes del portador, que trauen el nas per davall del faldó
  for (const s of [-1, 1]) {
    el(X(s * 0.052), Y(0.012), alt * 0.040, alt * 0.014, C.espart);
    el(X(s * 0.052), Y(0.018), alt * 0.034, alt * 0.012, C.espardenya);
  }

  // el faldó negre en campana, amb plecs, vora i la reixeta per on mira el portador
  g.fillStyle = C.faldo; g.beginPath();
  g.moveTo(X(-0.118), Y(0.535));
  g.lineTo(X(0.118), Y(0.535));
  g.quadraticCurveTo(X(0.20), Y(0.30), X(0.238), Y(0.045));
  g.quadraticCurveTo(X(0), Y(0.012), X(-0.238), Y(0.045));
  g.quadraticCurveTo(X(-0.20), Y(0.30), X(-0.118), Y(0.535));
  g.closePath(); g.fill();
  g.strokeStyle = C.faldoPlec; g.lineWidth = L(0.007);
  for (const k of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) {
    g.beginPath(); g.moveTo(X(k * 0.105), Y(0.52)); g.lineTo(X(k * 0.215), Y(0.05)); g.stroke();
  }
  g.strokeStyle = C.vora; g.lineWidth = L(0.016);
  g.beginPath(); g.moveTo(X(-0.232), Y(0.06)); g.quadraticCurveTo(X(0), Y(0.028), X(0.232), Y(0.06)); g.stroke();
  g.fillStyle = C.reixeta; g.fillRect(X(-0.068), Y(0.475), alt * 0.062, alt * 0.05);
  g.strokeStyle = C.barres; g.lineWidth = L(0.004);
  for (let i = 1; i < 5; i++) {
    g.beginPath(); g.moveTo(X(-0.068 + i * 0.0124), Y(0.475)); g.lineTo(X(-0.068 + i * 0.0124), Y(0.425)); g.stroke();
  }
  g.beginPath(); g.moveTo(X(-0.068), Y(0.45)); g.lineTo(X(-0.006), Y(0.45)); g.stroke();

  // la brusa gris blavosa (espatlles estretes de gegant de festa) i les mànegues
  for (const s of [-1, 1]) {
    poli([[s * 0.105, 0.785], [s * 0.150, 0.765], [s * 0.172, 0.555], [s * 0.128, 0.548]], C.brusaFosca);
    poli([[s * 0.126, 0.562], [s * 0.174, 0.568], [s * 0.176, 0.540], [s * 0.126, 0.534]], C.coll);   // puny blanc
  }
  g.fillStyle = C.brusa; g.beginPath();
  g.moveTo(X(-0.112), Y(0.53));
  g.quadraticCurveTo(X(-0.128), Y(0.66), X(-0.140), Y(0.775));
  g.quadraticCurveTo(X(0), Y(0.812), X(0.140), Y(0.775));
  g.quadraticCurveTo(X(0.128), Y(0.66), X(0.112), Y(0.53));
  g.closePath(); g.fill();
  g.strokeStyle = C.brusaFosca; g.lineWidth = L(0.005);
  g.beginPath(); g.moveTo(X(0), Y(0.785)); g.lineTo(X(0), Y(0.545)); g.stroke();
  for (const f of [0.60, 0.65, 0.70, 0.75]) el(X(0), Y(f), alt * 0.008, alt * 0.008, C.coll);

  // la faixa roja i la punta que penja a l'esquerra del gegant
  g.fillStyle = C.faixa; g.beginPath();
  g.moveTo(X(-0.124), Y(0.565)); g.quadraticCurveTo(X(0), Y(0.58), X(0.124), Y(0.565));
  g.lineTo(X(0.122), Y(0.505)); g.quadraticCurveTo(X(0), Y(0.49), X(-0.122), Y(0.505));
  g.closePath(); g.fill();
  poli([[0.045, 0.52], [0.085, 0.52], [0.098, 0.31], [0.062, 0.305]], C.faixaFosca);
  g.strokeStyle = C.faixa; g.lineWidth = L(0.004);
  for (let i = 0; i < 4; i++) {
    const fx = 0.064 + i * 0.01;
    g.beginPath(); g.moveTo(X(fx), Y(0.307)); g.lineTo(X(fx + 0.002), Y(0.285)); g.stroke();
  }

  // la mà esquerra porta el plec daurat de través, davant del pit; la dreta penja
  g.save();
  g.translate(X(0.03), Y(0.645));
  g.rotate(-0.72);
  g.fillStyle = C.plec; g.fillRect(-alt * 0.13, -alt * 0.016, alt * 0.26, alt * 0.032);
  g.fillStyle = C.plecFosc; g.fillRect(-alt * 0.13, alt * 0.006, alt * 0.26, alt * 0.010);
  g.fillRect(-alt * 0.13, -alt * 0.016, alt * 0.014, alt * 0.032);
  g.restore();
  poli([[0.150, 0.765], [0.118, 0.740], [0.090, 0.555], [0.122, 0.548]], C.brusaFosca);   // l'avantbraç esquerre doblegat
  el(X(0.118), Y(0.555), alt * 0.026, alt * 0.024, C.cara);
  el(X(-0.152), Y(0.522), alt * 0.024, alt * 0.024, C.cara);

  // coll de la camisa, coll i cap gran de cartó-pedra
  g.fillStyle = C.cara; g.fillRect(X(-0.034), Y(0.83), alt * 0.068, alt * 0.05);
  poli([[-0.062, 0.80], [0, 0.765], [0.062, 0.80], [0.032, 0.818], [0, 0.795], [-0.032, 0.818]], C.coll);
  for (const s of [-1, 1]) el(X(s * 0.098), Y(0.888), alt * 0.018, alt * 0.03, C.caraFosca);
  el(X(0), Y(0.895), alt * 0.10, alt * 0.106, C.cara);

  // cabell curt fosc, amb la ratlla al costat
  g.fillStyle = C.cabell; g.beginPath();
  g.moveTo(X(-0.102), Y(0.885));
  g.quadraticCurveTo(X(-0.11), Y(1.012), X(0), Y(1.008));
  g.quadraticCurveTo(X(0.11), Y(1.004), X(0.102), Y(0.885));
  g.quadraticCurveTo(X(0.09), Y(0.935), X(0.03), Y(0.948));
  g.quadraticCurveTo(X(-0.02), Y(0.955), X(-0.055), Y(0.938));
  g.quadraticCurveTo(X(-0.088), Y(0.93), X(-0.102), Y(0.885));
  g.closePath(); g.fill();

  // la cara pintada: galtes rosades, ulls, nas menut i somriure; afaitat
  el(X(-0.062), Y(0.866), alt * 0.022, alt * 0.019, C.galta);
  el(X(0.062), Y(0.866), alt * 0.022, alt * 0.019, C.galta);
  for (const s of [-1, 1]) {
    el(X(s * 0.038), Y(0.896), alt * 0.011, alt * 0.012, '#1e1612');
    el(X(s * 0.038 + 0.004), Y(0.9), alt * 0.004, alt * 0.004, 'rgba(255,255,255,0.85)');
    g.strokeStyle = C.cabell; g.lineWidth = L(0.006);
    g.beginPath(); g.moveTo(X(s * 0.018), Y(0.914)); g.quadraticCurveTo(X(s * 0.04), Y(0.924), X(s * 0.062), Y(0.914)); g.stroke();
  }
  el(X(0), Y(0.874), alt * 0.016, alt * 0.021, C.caraFosca);
  g.strokeStyle = C.llavi; g.lineWidth = L(0.008);
  g.beginPath(); g.arc(X(0), Y(0.862), alt * 0.026, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();

  return { espatllaY: Y(0.78), malucY: Y(0.53) };
}

/** Una carabassa amb ulls (una disfressa de xiquet, no un monstre). */
function carabassa(g, x, base, alt, llum = '#f5a63a') {
  g.fillStyle = '#c86a22';
  g.beginPath(); g.ellipse(x, base - alt * 0.5, alt * 0.5, alt * 0.42, 0, 0, TAU); g.fill();
  g.fillStyle = llum;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + s * alt * 0.08, base - alt * 0.58);
    g.lineTo(x + s * alt * 0.26, base - alt * 0.58);
    g.lineTo(x + s * alt * 0.17, base - alt * 0.42);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#7a3a10';
  g.beginPath(); g.arc(x, base - alt * 0.26, alt * 0.22, 0.1 * Math.PI, 0.9 * Math.PI); g.fill();
  g.fillStyle = '#4a6a2a';
  g.fillRect(x - alt * 0.03, base - alt * 0.94, alt * 0.06, alt * 0.12);
}

/* ───────────────────── els fons de cada nivell ───────────────────── */

function fonsMorella(g, w, h, P) {
  g.fillStyle = degradat(g, 0, 0, 0, h, P.cel0, P.cel2);
  g.fillRect(0, 0, w, h);
  // lluna
  g.fillStyle = 'rgba(240,230,200,0.85)';
  g.beginPath(); g.arc(w * 0.78, h * 0.17, h * 0.055, 0, TAU); g.fill();
  g.fillStyle = P.cel0;
  g.beginPath(); g.arc(w * 0.80, h * 0.155, h * 0.050, 0, TAU); g.fill();
  // serralada
  g.fillStyle = P.pedraFosca; g.globalAlpha = 0.55;
  g.beginPath(); g.moveTo(0, h * 0.62);
  for (let i = 0; i <= 10; i++) {
    const x = (i / 10) * w;
    const y = h * (0.46 + 0.10 * Math.sin(i * 1.7) + 0.03 * Math.sin(i * 4.1));
    g.lineTo(x, y);
  }
  g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
  g.globalAlpha = 1;
}

function migMorella(g, w, h, P) {
  const base = h * 0.94;
  // el castell de Morella: muralla + torres + el castell a dalt
  g.fillStyle = P.pedraFosca;
  merlets(g, w * 0.06, base - h * 0.20, w * 0.88, h * 0.20, w * 0.022, P.pedraFosca);
  g.fillStyle = P.pedra;
  torre(g, w * 0.18, base - h * 0.17, w * 0.055, h * 0.30, P.pedra, 'merlets');
  torre(g, w * 0.52, base - h * 0.17, w * 0.065, h * 0.36, P.pedra, 'merlets');
  torre(g, w * 0.82, base - h * 0.17, w * 0.05, h * 0.24, P.pedra, 'merlets');
  // finestres encegades
  g.fillStyle = 'rgba(255,190,90,0.55)';
  for (const [x, y] of [[0.505, 0.585], [0.53, 0.64], [0.17, 0.70], [0.815, 0.76]]) {
    g.fillRect(w * x, h * y, w * 0.008, h * 0.016);
  }
  // roca de la base
  g.fillStyle = P.terra0;
  g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.86);
  for (let i = 0; i <= 12; i++) g.lineTo((i / 12) * w, h * (0.86 + 0.03 * Math.sin(i * 2.3)));
  g.lineTo(w, h); g.closePath(); g.fill();
}

function fonsPeniscola(g, w, h, P) {
  g.fillStyle = degradat(g, 0, 0, 0, h, P.cel0, P.cel2);
  g.fillRect(0, 0, w, h);
  // estrelles
  g.fillStyle = 'rgba(230,240,255,0.55)';
  for (let i = 0; i < 46; i++) {
    const x = ((i * 97) % 100) / 100 * w;
    const y = ((i * 61) % 45) / 100 * h;
    g.fillRect(x, y, 1.6, 1.6);
  }
  // mar
  const mar = degradat(g, 0, h * 0.55, 0, h, P.mar1, P.mar0);
  g.fillStyle = mar;
  g.fillRect(0, h * 0.55, w, h * 0.45);
  // reflex de lluna a l'aigua
  g.fillStyle = 'rgba(235,230,200,0.16)';
  for (let i = 0; i < 12; i++) {
    const y = h * (0.58 + i * 0.030);
    const ample = w * (0.03 + i * 0.008);
    g.fillRect(w * 0.74 - ample / 2, y, ample, h * 0.006);
  }
}

function migPeniscola(g, w, h, P) {
  const base = h * 0.62;
  // el penyal i el castell del Papa Luna
  g.fillStyle = P.pedraFosca;
  g.beginPath();
  g.moveTo(w * 0.06, base + h * 0.10);
  g.lineTo(w * 0.13, base - h * 0.02);
  g.lineTo(w * 0.26, base - h * 0.04);
  g.lineTo(w * 0.36, base - h * 0.16);
  g.lineTo(w * 0.52, base - h * 0.14);
  g.lineTo(w * 0.60, base + h * 0.02);
  g.lineTo(w * 0.62, base + h * 0.12);
  g.closePath(); g.fill();
  // el pla del penyal on s'assenta el castell (així cap torre no flota)
  g.fillStyle = P.pedraFosca;
  g.beginPath();
  g.moveTo(w * 0.22, base - h * 0.14);
  g.lineTo(w * 0.26, base - h * 0.20);
  g.lineTo(w * 0.56, base - h * 0.21);
  g.lineTo(w * 0.58, base - h * 0.15);
  g.closePath(); g.fill();
  g.fillStyle = P.pedra;
  merlets(g, w * 0.29, base - h * 0.32, w * 0.24, h * 0.13, w * 0.022, P.pedra);
  torre(g, w * 0.245, base - h * 0.19, w * 0.045, h * 0.17, P.pedra, 'merlets');
  torre(g, w * 0.525, base - h * 0.19, w * 0.05, h * 0.21, P.pedra, 'merlets');
  g.fillStyle = 'rgba(255,200,110,0.5)';
  for (const [x, y] of [[0.335, 0.465], [0.40, 0.49], [0.46, 0.45]]) g.fillRect(w * x, h * y, w * 0.008, h * 0.016);
}

function fonsCastello(g, w, h, P) {
  g.fillStyle = degradat(g, 0, 0, 0, h, P.cel0, P.cel2);
  g.fillRect(0, 0, w, h);
  // fum i guspira de la pirotècnia (color permés: foc)
  // una esclatada de pirotècnia: guspires en radial (color permés: foc)
  const cx = w * 0.22; const cy = h * 0.26;
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU + 0.2;
    const llarg = h * (0.06 + 0.11 * ((i * 37) % 100) / 100);
    g.strokeStyle = i % 3 ? 'rgba(240,160,60,0.55)' : 'rgba(255,220,150,0.6)';
    g.lineWidth = Math.max(1, h * 0.0026);
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * llarg * 0.35, cy + Math.sin(a) * llarg * 0.35);
    g.lineTo(cx + Math.cos(a) * llarg, cy + Math.sin(a) * llarg);
    g.stroke();
  }
  g.fillStyle = 'rgba(255,200,120,0.30)';
  g.beginPath(); g.arc(cx, cy, h * 0.035, 0, TAU); g.fill();
}

function migCastello(g, w, h, P) {
  const base = h * 0.95;
  // les gaiates de Castelló: figures grans, un poc grotesques, amb barret i nas
  const gaiates = [
    { x: 0.14, alt: 0.40, ample: 0.055 },
    { x: 0.62, alt: 0.44, ample: 0.058 },
    { x: 0.84, alt: 0.36, ample: 0.050 },
  ];
  for (const [i, gai] of gaiates.entries()) {
    const alt = h * gai.alt;
    const ample = w * gai.ample;
    g.fillStyle = i % 2 ? P.pedra : P.pedraFosca;
    // cos
    g.beginPath();
    g.moveTo(w * gai.x - ample, base);
    g.lineTo(w * gai.x - ample * 0.62, base - alt * 0.82);
    g.lineTo(w * gai.x + ample * 0.62, base - alt * 0.82);
    g.lineTo(w * gai.x + ample, base);
    g.closePath(); g.fill();
    // cap gran i barret
    g.beginPath(); g.arc(w * gai.x, base - alt * 0.90, ample * 0.52, 0, TAU); g.fill();
    g.fillStyle = P.pedra;
    g.fillRect(w * gai.x - ample * 0.62, base - alt * 1.02, ample * 1.24, alt * 0.05);
    g.beginPath();
    g.ellipse(w * gai.x, base - alt * 1.06, ample * 0.46, alt * 0.035, 0, 0, TAU); g.fill();
    // nas gran (el tret que les fa gaiates)
    g.beginPath();
    g.moveTo(w * gai.x - ample * 0.10, base - alt * 0.92);
    g.lineTo(w * gai.x + ample * 0.22, base - alt * 0.90);
    g.lineTo(w * gai.x - ample * 0.08, base - alt * 0.84);
    g.closePath(); g.fill();
    // ulls
    g.fillStyle = 'rgba(255,220,140,0.75)';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(w * gai.x + s * ample * 0.20, base - alt * 0.94, ample * 0.055, 0, TAU); g.fill(); }
    g.fillStyle = i % 2 ? P.pedra : P.pedraFosca;
  }
  // la plaça
  g.fillStyle = P.terra0;
  g.fillRect(0, base - h * 0.05, w, h * 0.05);
}

function fonsVilareal(g, w, h, P) {
  g.fillStyle = degradat(g, 0, 0, 0, h, P.cel0, P.cel2);
  g.fillRect(0, 0, w, h);
  // fanalets de festa (una línia de llums càlides)
  g.strokeStyle = 'rgba(240,220,180,0.25)'; g.lineWidth = Math.max(1, h * 0.002);
  g.beginPath(); g.moveTo(0, h * 0.18); g.quadraticCurveTo(w * 0.5, h * 0.26, w, h * 0.16); g.stroke();
}

function migVilareal(g, w, h, P) {
  const base = h * 0.95;
  // la plaça Major: cases amb arcs, l'església i el campanar
  g.fillStyle = P.pedraFosca;
  g.fillRect(0, base - h * 0.30, w, h * 0.30);
  g.fillStyle = P.pedra;
  for (let i = 0; i < 7; i++) {
    const x = w * (0.03 + i * 0.135);
    g.beginPath();
    g.arc(x + w * 0.045, base - h * 0.16, w * 0.040, Math.PI, 0);
    g.fill();
    g.fillRect(x + w * 0.005, base - h * 0.16, w * 0.080, h * 0.16);
    g.fillStyle = P.pedraFosca;
    g.fillRect(x + w * 0.008, base - h * 0.148, w * 0.074, h * 0.148);
    g.fillStyle = P.pedra;
  }
  // campanar amb teulada de rajola
  g.fillStyle = P.pedra;
  g.fillRect(w * 0.80, base - h * 0.62, w * 0.085, h * 0.62);
  g.fillStyle = '#8a3a24';
  g.beginPath();
  g.moveTo(w * 0.785, base - h * 0.62);
  g.lineTo(w * 0.8425, base - h * 0.76);
  g.lineTo(w * 0.90, base - h * 0.62);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,210,130,0.55)';
  g.fillRect(w * 0.828, base - h * 0.52, w * 0.022, h * 0.03);
  // fanals
  for (const x of [0.18, 0.46, 0.68]) {
    g.fillStyle = 'rgba(255,190,90,0.65)';
    g.beginPath(); g.arc(w * x, base - h * 0.34, h * 0.014, 0, TAU); g.fill();
  }
}

const FONS = { morella: fonsMorella, peniscola: fonsPeniscola, castello: fonsCastello, vilareal: fonsVilareal };
const MIG = { morella: migMorella, peniscola: migPeniscola, castello: migCastello, vilareal: migVilareal };

/* ───────────────────── les quatre vinyetes ───────────────────── */

/**
 * La capa de davant: els personatges. Canvia amb la vinyeta (0…3).
 *   0 · el poble i el Butoni que arriba
 *   1 · el personatge del nivell (Papa Luna / Tombatossals / Pasqualet)
 *   2 · els xiquets disfressats i la nit de caramels
 *   3 · la Perola que s'ompli (o es buida) de caramels
 */
function davantVinyeta(g, w, h, nivell, vinyeta) {
  const base = h * 0.95;
  if (vinyeta === 0) {
    butoni(g, w * 0.30, base, h * 0.30);
  } else if (vinyeta === 1) {
    if (nivell === 'morella') { butoni(g, w * 0.68, base, h * 0.26); butoni(g, w * 0.80, base, h * 0.20); }
    else if (nivell === 'peniscola') papaLuna(g, w * 0.34, base, h * 0.48);
    else if (nivell === 'castello') tombatossals(g, w * 0.36, base, h * 0.60);
    else pasqualet(g, w * 0.36, base, h * 0.56);
  } else if (vinyeta === 2) {
    const xi = nivell === 'peniscola' ? 0.24 : 0.30;
    xiquet(g, w * xi, base, h * 0.22, '#2b2630', '#7a2230');
    xiquet(g, w * (xi + 0.10), base, h * 0.20, '#2b3026', '#2a4a6a');
    xiquet(g, w * (xi + 0.19), base, h * 0.18, '#302630', '#5a4a20');
    carabassa(g, w * (xi + 0.30), base - h * 0.02, h * 0.16);
    // i el Butoni a l'altre costat, plantant-los cara (sense violència: espant)
    butoni(g, w * 0.74, base, h * 0.24);
  } else {
    // la Perola de coure amb caramels que brillen (color permés)
    const cx = w * 0.5; const cy = base - h * 0.10;
    g.fillStyle = '#a2703f';
    g.beginPath(); g.ellipse(cx, cy, w * 0.14, h * 0.10, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#8a5a34';
    g.fillRect(cx - w * 0.14, cy, w * 0.28, h * 0.05);
    g.fillStyle = '#d9a441';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU;
      const rr = w * 0.11 * Math.sqrt((i * 37 % 100) / 100);
      const x = cx + Math.cos(a) * rr;
      const y = cy - h * 0.02 - Math.abs(Math.sin(a)) * h * 0.035;
      g.beginPath(); g.arc(x, y, h * 0.012, 0, TAU); g.fill();
    }
    // la llum que puja
    const ll = g.createRadialGradient(cx, cy - h * 0.04, 0, cx, cy - h * 0.04, w * 0.18);
    ll.addColorStop(0, 'rgba(255,190,90,0.34)');
    ll.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = ll;
    g.beginPath(); g.arc(cx, cy - h * 0.04, w * 0.18, 0, TAU); g.fill();
    butoni(g, w * 0.80, base, h * 0.22);
  }
}

/**
 * Pinta una capa d'una vinyeta.
 * @param {HTMLCanvasElement} desti
 * @param {{nivell:string, vinyeta:number, capa:'fons'|'mig'|'davant', w?:number, h?:number}} o
 */
export function pintarCapa(desti, { nivell, vinyeta, capa, w, h }) {
  if (!desti?.getContext) return null;
  const W = w ?? desti.width;
  const H = h ?? desti.height;
  if (desti.width !== W) desti.width = W;
  if (desti.height !== H) desti.height = H;
  const g = desti.getContext('2d');
  g.clearRect(0, 0, W, H);
  const P = PALETA_INTRO[nivell] ?? PALETA_INTRO.morella;
  if (capa === 'fons') (FONS[nivell] ?? fonsMorella)(g, W, H, P);
  else if (capa === 'mig') (MIG[nivell] ?? migMorella)(g, W, H, P);
  else davantVinyeta(g, W, H, nivell, Math.max(0, Math.min(3, vinyeta | 0)));
  return desti;
}

/**
 * Pinta una vinyeta sencera en un sol canvas (per a captures i per a la fitxa).
 */
export function pintarVinyeta(desti, { nivell, vinyeta, w, h }) {
  if (!desti?.getContext) return null;
  const W = w ?? desti.width;
  const H = h ?? desti.height;
  if (desti.width !== W) desti.width = W;
  if (desti.height !== H) desti.height = H;
  const g = desti.getContext('2d');
  const tmp = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (!tmp) return null;
  for (const capa of ['fons', 'mig', 'davant']) {
    tmp.width = W; tmp.height = H;
    pintarCapa(tmp, { nivell, vinyeta, capa, w: W, h: H });
    g.drawImage(tmp, 0, 0);
  }
  return desti;
}

export default { pintarCapa, pintarVinyeta, NIVELLS_INTRO, PALETA_INTRO, VERSIO_VINYETES_INTRO };
export const MODUL_VINYETES_INTRO = Object.freeze({ id: 'art.vinyetes_intro', contracte: '1.1.0' });
