/**
 * tombatossals.js — Tombatossals, el gegant bonàs de Castelló (joc/src/art/criatures/tombatossals.js)
 * CAIXA2 · contracte 1.1.0 · R30-GEGANTS-v2 · versió 2.0.3 (substituïx la 1.0.2 de pedra)
 * 2.0.3 (02/11, PROVAT NAVEGADOR del B15-02 v3.1): anti-lliscament. L'actor v3.1 comença a fugir
 *   en el mateix tic de l'impacte, i el sobresalt de 1,6 s («aturat» forçat per un impacte nou)
 *   feia lliscar el gegant amb els peus quiets: 1,66 caselles a ×1 i 8,2 a ×5 (Chromium/SwiftShader,
 *   Morella); amb una GPU real a 60 fps i ×5 haurien sigut fins a 12,8 (1,6 s × 5 × 1,6 caselles/s).
 *   Ara el sobresalt d'un IMPACTE s'acaba quan l'entitat ha lliscat més de LLISCA_MAX (0,25
 *   caselles): les cames es mouen. Si l'actor no es mou (fugida bloquejada, o una pausa de
 *   sobresalt a l'actor), dura els 1,6 s sencers. `aturar()` explícit (vinyetes, fitxa) no canvia.
 * 2.0.1: llig l'actor de joc B15-02 de CAIXA (`entitat.dades.estat` i `entitat.dades.impactes`)
 *        i afig la postura `fugint` (fuig espantat de la traca). La resta, igual que la 2.0.0.
 * 2.0.2: llig també els estats nous del B15-02 v2 (CAIXA, 01/11 20:57): `alCau` (s'hi amaga i
 *        continua VISIBLE) i la fugida `bloquejada` (no troba camí i es queda quiet) → `aturat`,
 *        espantat i amb les orelles tapades, en lloc de quedar-se tan tranquil o «córrer en el lloc».
 *        `fora` no demana res a l'art: l'actor fa `visible = false` i el motor deixa de pintar-lo.
 *
 * L'ENCÀRREC (nota `20261101-1840_CLAUDE_PER_A_PROFE2_I_CAIXA2`): «enorme, bonàs, roba de
 * llaurador, porra/garrot de fusta; postures: caminar, aturat per la pirotècnia (tapant-se les
 * orelles), reclutat (content)». A Castelló (la Magdalena) només la pirotècnia l'atura; després
 * es queda amb nosaltres.
 *
 * QUI ÉS: el gegant de la rondalla de Josep Pascual Tirado (*Tombatossals*, 1930), el que «tombava
 * tossals» i va ajudar a fer la Plana. Ací va vestit de **llaurador de la Plana**:
 *   · **mocador al cap** nugat al clatell (les orelles queden fora: se les ha de poder tapar),
 *   · **camisa de lli** amb les mànegues arromangades i **armilla** oberta amb botons de llautó,
 *   · **faixa** ampla amb el nus i les puntes caient al costat esquerre,
 *   · **saragüells** blancs lligats davall del genoll, **mitges** i **espardenyes de careta**,
 *   · la **manta morellana** enrotllada en bandolera (ratlles apagades: res de neó, regla O4),
 *   · el **garrot**: un bastó de fusta amb pom de soca. És el bastó de caminar d'un gegant;
 *     **no pega mai a ningú**. En `atacar` pica a terra (com un BU que fa tremolar el sòl).
 *
 * LES TRES POSTURES DE L'ENCÀRREC (i com les demana el motor):
 *   · `caminar`   — pas feixuc, garrot de bastó. `entitat.anim = 'caminar'` (o `correr`).
 *   · `aturat`    — la pirotècnia l'atura: deixa caure el garrot, es tapa les orelles amb les
 *                   dos mans, ulls apretats, genolls un poc doblegats i tremolor.
 *                   `entitat.anim = 'estabornit'` (també `atordit`, `penjat`) o `t.aturar()`.
 *   · `reclutat`  — content: alça el garrot com una bandera, l'altra mà al maluc, bota i somriu.
 *                   `entitat.anim = 'celebrar'` o `t.reclutar()`. Després, en repòs i caminant,
 *                   porta el garrot a l'espatla i somriu (`t.reclutat === true`).
 *   · `fugint`    — (2.0.1) fuig espantat: corre inclinat, mira arrere per damunt de l'espatla,
 *                   «ai». `entitat.anim = 'fugir'` o l'actor B15-02 en `dades.estat = 'fugint'`.
 *
 * L'ACTOR DE JOC B15-02 (CAIXA, `src/jugabilitat/tombatossals.js`) no canvia `entitat.anim`: guarda
 * l'estat a `entitat.dades`. El model el llig tot sol, sense cap número de joc:
 *   · `dades.estat === 'fugint'` → `fugint` (si el motor no ha posat cap altra animació),
 *   · (2.0.2) `dades.estat === 'fugint'` amb `dades.fugida.bloquejada` → `aturat`: sense camí,
 *     es queda quiet i espantat (abans corria en el lloc),
 *   · (2.0.2) `dades.estat === 'alCau'` → `aturat`: amagat al Cau, espantat, fins que el reclutem,
 *   · `dades.estat === 'reclutat'` → reclutat (somriu, garrot a l'espatla),
 *   · cada impacte nou a `dades.impactes` (un per activació de pirotècnia) → es tapa les
 *     orelles 1,6 s (`aturat`) i després torna al que mane l'estat.
 *
 * L'API (la mateixa forma que `papa_luna.js` i que la v1, per a no trencar res):
 *
 *   const t = crearTombatossals({ variant: 0 }, equilibri);   // equilibri.herois.tombatossals.alcada
 *   escena.add(t.objecte);                 // origen als peus, mira cap a +Z
 *   t.actualitzar(dt, entitat);            // entitat.anim mana; entitat.reclutat (opcional)
 *   t.aturar({ durada });  t.reclutar({ durada });   // cinemàtiques (tornen una promesa)
 *   t.posar('aturat', 0.5);                // postura congelada (fitxa, proves, vinyetes)
 *   t.punts();                             // mans, orelles i garrot en coordenades de l'objecte
 *   t.alliberar();                         // (= destruir)
 *
 * Ací no hi ha cap número de joc (ni el ×0,05 de B15, ni valentia): això és d'ELENA. El model
 * només respecta `alcada` i `radi` si li arriben per `equilibri`.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import { prepararPeca, tubCorbat } from '../esquelet.js';

export const VERSIO_TOMBATOSSALS = '2.0.3';
/** Alçada canònica (del sòl al nus del mocador). El Papa Luna (D02) en fa 1,678: este és 1,43 voltes ell. */
export const ALCADA_TOMBATOSSALS = 2.42;
/** Radi de col·lisió: és ample d'espatles i de panxa. */
export const RADI_TOMBATOSSALS = 0.55;
/** Les tres postures de l'encàrrec. */
export const POSTURES_TOMBATOSSALS = Object.freeze(['caminar', 'aturat', 'reclutat']);

/* ── colors (terra, lli, llana i fusta; el viu només als ulls) ──────────────── */
const PELL = 0xd2a07a;
const PELL_FOSCA = 0xb98260;
const NAS = 0xc98a68;
const GALTES = 0xc77a62;
const BARBA = 0x4a3424;
const CABELL = 0x3b2a1e;
const CAMISA = 0xebe3d1;
const CAMISA_OMBRA = 0xd5cab3;
const SARAGUELLS = 0xeee6d4;
const MITJA = 0xefe9dc;
const ESPART = 0xc6a875;
const CARETA = 0x2d3543;
const VETA = 0x1d2430;
const BOTO = 0xc9a659;
const FUSTA = 0x7a5333;
const FUSTA_FOSCA = 0x5b3d24;
const FUSTA_CLARA = 0x9b6f46;
const ULL_BLANC = 0xf2eee4;
const IRIS = 0x5a3a1c;
const BOCA = 0x4e1f1c;
const LLAVI = 0xa65b4c;
const DENTS = 0xf1eadb;

/** Tres llauradors: canvien la faixa, el mocador, l'armilla i la manta; la cara, no. */
const VARIANTS = [
  { faixa: 0x4b2f55, mocador: 0xa4493b, mocadorFosc: 0x7c3229, armilla: 0x5a3b26, armillaFosca: 0x45301f,
    manta: [0xb3533c, 0xd8c8a2, 0x5f6b3a, 0x2f3a4f] },
  { faixa: 0x27252b, mocador: 0x46607f, mocadorFosc: 0x324660, armilla: 0x3d4047, armillaFosca: 0x2c2f35,
    manta: [0x8f3f34, 0xdcd0b0, 0x48603f, 0x6a4a2f] },
  { faixa: 0x7a2b27, mocador: 0x56693f, mocadorFosc: 0x3f4d2e, armilla: 0x6b4a2b, armillaFosca: 0x533820,
    manta: [0x3b4a66, 0xe0d3b2, 0x9a5a34, 0x5a4a3a] },
];

/* ── mides del cos (metres de model, l'escala del Papa Luna) ────────────────── */
const Y_MALUC = 1.10;          // articulació del maluc
const X_CAMA = 0.17;
const LL_CUIXA = 0.52;         // maluc → genoll
const LL_CANYELLA = 0.44;      // genoll → turmell (el turmell queda a 0,14 del sòl)
const Y_TURMELL_SOL = 0.14;
const Y_ESPATLA = 0.68;        // espatla respecte del maluc (1,78 al sòl)
const X_ESPATLA = 0.43;
const LL_BRAC = 0.40;          // espatla → colze
const LL_AVANTBRAC = 0.38;     // colze → centre del puny
const Y_COLL = 0.80;           // base del coll respecte del maluc (1,90 al sòl)
const LL_GARROT = 1.50;
/** On l'agafa: distància des de la punta de baix del garrot. */
const AGAFADA = Object.freeze({ ma: 1.07, espatla: 0.24, amunt: 0.42 });
/** Les orelles, en coordenades del cap (on han d'anar les mans quan la traca peta). */
const ORELLA = Object.freeze([0.198, 0.245, 0.0]);

const PERFIL_TORS = [
  [0.27, 0.98], [0.31, 1.06], [0.345, 1.22], [0.36, 1.40], [0.375, 1.58],
  [0.37, 1.70], [0.33, 1.80], [0.25, 1.87], [0.14, 1.92], [0.11, 1.95],
];
const ESCALA_Z_TORS = 0.80;

function radiTors(y) {
  if (y <= PERFIL_TORS[0][1]) return PERFIL_TORS[0][0];
  for (let i = 1; i < PERFIL_TORS.length; i++) {
    const [r1, y1] = PERFIL_TORS[i];
    const [r0, y0] = PERFIL_TORS[i - 1];
    if (y <= y1) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return PERFIL_TORS[PERFIL_TORS.length - 1][0];
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const suau = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));

function mallaDe(peces, material, nom) {
  const llestes = peces.map((p) => (p.index ? p.toNonIndexed() : p));
  const g = mergeGeometries(llestes, false);
  for (const p of peces) p.dispose();
  for (const p of llestes) if (!peces.includes(p)) p.dispose();
  const malla = new THREE.Mesh(g, material);
  malla.name = nom;
  malla.castShadow = true;
  malla.receiveShadow = true;
  return malla;
}

/* ───────────────────────────── el garrot ───────────────────────────── */

/** El garrot de soca: origen a la punta de baix, eix +Y, 1,50 m. */
function geometriaGarrot() {
  const p = [];
  p.push(prepararPeca(new THREE.CylinderGeometry(0.041, 0.029, 1.30, 7, 4), FUSTA, CELDA_ATLES.FUSTA,
    { pos: [0, 0.65, 0], soroll: 0.004, llavor: 41, ombraBaix: 0.10 }));
  // el pom de soca, amb tres nucs
  p.push(prepararPeca(new THREE.SphereGeometry(0.083, 8, 6), FUSTA_CLARA, CELDA_ATLES.FUSTA,
    { escala: [1, 1.18, 1], pos: [0, 1.39, 0], soroll: 0.010, llavor: 43 }));
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + 0.4;
    p.push(prepararPeca(new THREE.SphereGeometry(0.032, 5, 4), FUSTA_FOSCA, CELDA_ATLES.FUSTA,
      { pos: [Math.cos(a) * 0.07, 1.36 + i * 0.035, Math.sin(a) * 0.07], soroll: 0.004, llavor: 44 + i }));
  }
  // nucs de la vara i l'anell de cuir on l'agafa
  for (const [y, a] of [[0.38, 0.5], [0.71, 2.6], [1.18, 4.4]]) {
    p.push(prepararPeca(new THREE.SphereGeometry(0.022, 5, 4), FUSTA_FOSCA, CELDA_ATLES.FUSTA,
      { escala: [1, 1.4, 1], pos: [Math.cos(a) * 0.033, y, Math.sin(a) * 0.033] }));
  }
  p.push(prepararPeca(new THREE.CylinderGeometry(0.044, 0.044, 0.07, 7), FUSTA_FOSCA, CELDA_ATLES.TELA,
    { pos: [0, AGAFADA.ma, 0] }));
  const llestes = p.map((g) => (g.index ? g.toNonIndexed() : g));
  const g = mergeGeometries(llestes, false);
  for (const x of p) x.dispose();
  for (const x of llestes) if (!p.includes(x)) x.dispose();
  return g;
}

/* ───────────────────────────── les cames ───────────────────────────── */

function construirCama(pal, s, material, llav) {
  const cuixa = new THREE.Group();
  cuixa.name = s > 0 ? 'tomba_cama_esq' : 'tomba_cama_dreta';
  cuixa.position.set(s * X_CAMA, 0, 0);

  // saragüells: amples i bufats, lligats davall del genoll
  const pc = [];
  pc.push(prepararPeca(new THREE.LatheGeometry(v2([
    [0.085, -0.56], [0.118, -0.53], [0.150, -0.44], [0.172, -0.30], [0.180, -0.15], [0.172, -0.02], [0.120, 0.05],
  ]), 10), SARAGUELLS, CELDA_ATLES.TELA, { soroll: 0.006, llavor: llav, ombraBaix: 0.28 }));
  pc.push(prepararPeca(new THREE.TorusGeometry(0.104, 0.016, 4, 12), VETA, CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, -0.535, 0] }));
  // plec vertical del costat
  pc.push(prepararPeca(new THREE.BoxGeometry(0.018, 0.40, 0.03), CAMISA_OMBRA, CELDA_ATLES.TELA,
    { pos: [s * 0.172, -0.25, 0.0], rot: [0, 0, -s * 0.05] }));
  cuixa.add(mallaDe(pc, material, `${cuixa.name}_saraguells`));

  const genoll = new THREE.Group();
  genoll.name = `${cuixa.name}_genoll`;
  genoll.position.set(0, -LL_CUIXA, 0);
  cuixa.add(genoll);

  const pg = [];
  pg.push(prepararPeca(new THREE.LatheGeometry(v2([
    [0.060, -LL_CANYELLA - 0.01], [0.072, -0.36], [0.096, -0.20], [0.094, -0.08], [0.086, 0.02],
  ]), 9), MITJA, CELDA_ATLES.TELA, { soroll: 0.003, llavor: llav + 3, ombraBaix: 0.22 }));
  genoll.add(mallaDe(pg, material, `${cuixa.name}_mitja`));

  const turmell = new THREE.Group();
  turmell.name = `${cuixa.name}_turmell`;
  turmell.position.set(0, -LL_CANYELLA, 0);
  genoll.add(turmell);

  // espardenya de careta: sola d'espart, careta fosca i vetes creuades al turmell
  const pp = [];
  const ySola = -Y_TURMELL_SOL + 0.0225;
  pp.push(prepararPeca(new THREE.BoxGeometry(0.150, 0.045, 0.33), ESPART, CELDA_ATLES.ESPART,
    { pos: [0, ySola, 0.055], soroll: 0.002, llavor: llav + 5 }));
  pp.push(prepararPeca(new THREE.SphereGeometry(0.076, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), CARETA, CELDA_ATLES.TELA,
    { escala: [0.98, 0.95, 1.55], pos: [0, ySola + 0.02, 0.105] }));
  pp.push(prepararPeca(new THREE.SphereGeometry(0.070, 7, 5), MITJA, CELDA_ATLES.TELA,
    { escala: [0.95, 0.85, 1.1], pos: [0, ySola + 0.07, -0.01] }));
  for (const [y, inc] of [[0.0, 0.25], [0.05, -0.25]]) {
    pp.push(prepararPeca(new THREE.TorusGeometry(0.066, 0.009, 3, 10), VETA, CELDA_ATLES.TELA,
      { rot: [Math.PI / 2 + inc, 0, 0], pos: [0, y - 0.01, 0.0] }));
  }
  pp.push(prepararPeca(new THREE.BoxGeometry(0.15, 0.012, 0.016), VETA, CELDA_ATLES.TELA,
    { rot: [0, 0.5, 0], pos: [0, ySola + 0.075, 0.07] }));
  pp.push(prepararPeca(new THREE.BoxGeometry(0.15, 0.012, 0.016), VETA, CELDA_ATLES.TELA,
    { rot: [0, -0.5, 0], pos: [0, ySola + 0.075, 0.07] }));
  turmell.add(mallaDe(pp, material, `${cuixa.name}_espardenya`));

  return { cuixa, genoll, turmell };
}

/* ───────────────────────────── el tors ───────────────────────────── */

function puntManta(theta, y, d) {
  const r = radiTors(y) + d;
  return [Math.sin(theta) * r, y, Math.cos(theta) * r * ESCALA_Z_TORS + (theta > -0.2 && theta < 0.2 ? 0.0 : 0)];
}

function construirTors(pal, material, llav) {
  const p = [];
  // camisa de lli: el tors sencer, panxut però no gros de fira
  p.push(prepararPeca(new THREE.LatheGeometry(v2(PERFIL_TORS), 12), CAMISA, CELDA_ATLES.TELA,
    { escala: [1, 1, ESCALA_Z_TORS], soroll: 0.004, llavor: llav, ombraBaix: 0.22 }));
  // la panxa de bon menjar
  p.push(prepararPeca(new THREE.SphereGeometry(0.30, 10, 7), CAMISA, CELDA_ATLES.TELA,
    { escala: [1.10, 0.95, 0.86], pos: [0, 1.30, 0.06], soroll: 0.004, llavor: llav + 1, ombraBaix: 0.30 }));
  // pit obert: un poc de pell davall del coll de la camisa
  p.push(prepararPeca(new THREE.SphereGeometry(0.075, 8, 6), PELL, CELDA_ATLES.PELL,
    { escala: [1.2, 1.1, 0.5], pos: [0, 1.845, 0.205] }));
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.11, 0.075, 0.018), CAMISA_OMBRA, CELDA_ATLES.TELA,
      { rot: [-0.55, 0, s * 0.62], pos: [s * 0.068, 1.875, 0.215] }));
  }

  // armilla oberta pel davant (lathe amb forat) i botons de llautó
  const obert = 0.44;
  const perfilArmilla = PERFIL_TORS.filter(([, y]) => y >= 1.20 && y <= 1.88).map(([r, y]) => [r + 0.014, y]);
  p.push(prepararPeca(new THREE.LatheGeometry(v2(perfilArmilla), 12, obert, Math.PI * 2 - obert * 2), pal.armilla,
    CELDA_ATLES.TELA, { escala: [1, 1, ESCALA_Z_TORS + 0.012], soroll: 0.003, llavor: llav + 2, ombraBaix: 0.20 }));
  for (const s of [-1, 1]) {
    // vora de l'armilla (un ribet més fosc)
    const ys = [1.24, 1.42, 1.60, 1.76];
    for (const y of ys) {
      const r = radiTors(y) + 0.024;
      p.push(prepararPeca(new THREE.SphereGeometry(0.014, 5, 4), BOTO, CELDA_ATLES.METALL,
        { pos: [Math.sin(s * obert) * r, y, Math.cos(obert) * r * ESCALA_Z_TORS + 0.008] }));
    }
    const vora = [1.22, 1.4, 1.58, 1.7, 1.8, 1.87].map(y => {
      const r = radiTors(y) + 0.019;
      return [Math.sin(s * obert) * r, y, Math.cos(obert) * r * (ESCALA_Z_TORS + 0.012)];
    });
    p.push(prepararPeca(tubCorbat(vora, [0.014, 0.016, 0.009], 7, 5),
      pal.armillaFosca, CELDA_ATLES.TELA, { ombraBaix: 0.26 }));
  }

  // faixa ampla, amb el nus i les puntes al costat esquerre
  // Tancadors de la faixa
  for (const costat of [-1, 1]) {
    p.push(prepararPeca(new THREE.OctahedronGeometry(0.027), 0xf4bf5d, CELDA_ATLES.METALL,
      { pos: [costat * 0.083, 1.12, (radiTors(1.12) + 0.042) * ESCALA_Z_TORS], escala: [0.8, 1.45, 0.6], ombraBaix: 0.12 }));
  }
  const perfilFaixa = [[radiTors(1.00) + 0.030, 1.00], [radiTors(1.07) + 0.040, 1.07], [radiTors(1.15) + 0.040, 1.15],
    [radiTors(1.23) + 0.028, 1.23]];
  p.push(prepararPeca(new THREE.LatheGeometry(v2(perfilFaixa), 12), pal.faixa, CELDA_ATLES.TELA,
    { escala: [1, 1, ESCALA_Z_TORS + 0.03], soroll: 0.003, llavor: llav + 3, ombraBaix: 0.12 }));
  for (const y of [1.06, 1.12, 1.18]) {
    p.push(prepararPeca(new THREE.TorusGeometry(radiTors(y) + 0.043, 0.0045, 3, 18), pal.armillaFosca, CELDA_ATLES.TELA,
      { rot: [Math.PI / 2, 0, 0], escala: [1, ESCALA_Z_TORS + 0.03, 1], pos: [0, y, 0] }));
  }
  const aNus = 1.05;
  const rNus = radiTors(1.12) + 0.06;
  const nus = [Math.sin(aNus) * rNus, 1.12, Math.cos(aNus) * rNus * ESCALA_Z_TORS];
  p.push(prepararPeca(new THREE.SphereGeometry(0.058, 7, 5), pal.faixa, CELDA_ATLES.TELA,
    { escala: [1, 0.85, 0.8], pos: nus, soroll: 0.004, llavor: llav + 4 }));
  for (const [dx, inc, ll] of [[-0.02, 0.10, 0.34], [0.035, -0.06, 0.28]]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.075, ll, 0.018), pal.faixa, CELDA_ATLES.TELA,
      { rot: [0.08, aNus * 0.9, inc], pos: [nus[0] + dx, 1.12 - ll / 2 - 0.02, nus[2] + 0.01], ombraBaix: 0.30 }));
  }

  // la manta morellana enrotllada en bandolera: de l'espatla esquerra al maluc dret
  const RATLLES = pal.manta;
  const trams = 6;
  for (const costat of [1, -1]) {           // 1 = pel davant, -1 = per l'esquena
    for (let i = 0; i < trams; i++) {
      const u0 = i / trams;
      const u1 = (i + 1) / trams;
      const punts = [];
      for (let k = 0; k <= 3; k++) {
        const u = u0 + ((u1 - u0) * k) / 3;
        const theta = Math.PI / 2 - costat * u * Math.PI;
        const y = 1.86 - u * 0.72;
        punts.push(puntManta(theta, y, 0.052));
      }
      punts[0][0] = punts[0][0] * 1.0;
      p.push(prepararPeca(tubCorbat(punts, [0.056, 0.058, 0.056], 3, 5), RATLLES[(i + (costat > 0 ? 0 : 1)) % RATLLES.length],
        CELDA_ATLES.TELA, { soroll: 0.003, llavor: llav + 10 + i, ombraBaix: 0.10 }));
    }
  }
  // el plec de la manta damunt de l'espatla
  p.push(prepararPeca(new THREE.SphereGeometry(0.075, 7, 5), RATLLES[0], CELDA_ATLES.TELA,
    { escala: [1.15, 0.75, 1.25], pos: [0.30, 1.885, 0.0] }));

  const malla = mallaDe(p, material, 'tomba_tors');
  malla.geometry.translate(0, -Y_MALUC, 0);
  return malla;
}

/* ───────────────────────────── el cap ───────────────────────────── */

function construirCap(pal, material, llav) {
  const cap = new THREE.Group();
  cap.name = 'tomba_cap';
  cap.position.set(0, Y_COLL, 0.02);
  const C = [0, 0.25, 0.02];                     // centre del crani
  const p = [];
  p.push(prepararPeca(new THREE.CylinderGeometry(0.105, 0.120, 0.15, 10), PELL, CELDA_ATLES.PELL,
    { pos: [0, 0.05, 0], ombraBaix: 0.35 }));
  p.push(prepararPeca(new THREE.SphereGeometry(0.205, 12, 9), PELL, CELDA_ATLES.PELL,
    { escala: [0.96, 1.06, 0.98], pos: C, soroll: 0.003, llavor: llav, ombraBaix: 0.20 }));
  // barbeta forta i galtes
  p.push(prepararPeca(new THREE.SphereGeometry(0.15, 8, 6), PELL, CELDA_ATLES.PELL,
    { escala: [1.08, 0.80, 0.95], pos: [0, 0.165, 0.075] }));
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.SphereGeometry(0.052, 7, 5), GALTES, CELDA_ATLES.PELL,
      { escala: [1, 0.78, 0.55], pos: [s * 0.112, 0.205, 0.168] }));
    // orelles grosses (són l'objectiu de les mans)
    p.push(prepararPeca(new THREE.SphereGeometry(0.060, 7, 6), PELL_FOSCA, CELDA_ATLES.PELL,
      { escala: [0.42, 1.0, 0.72], pos: [s * ORELLA[0], ORELLA[1], ORELLA[2]] }));
    p.push(prepararPeca(new THREE.SphereGeometry(0.030, 5, 4), NAS, CELDA_ATLES.PELL,
      { escala: [0.5, 1.0, 0.7], pos: [s * (ORELLA[0] + 0.012), ORELLA[1], ORELLA[2] + 0.004] }));
  }
  // nas gros de bona persona
  p.push(prepararPeca(new THREE.SphereGeometry(0.058, 8, 6), NAS, CELDA_ATLES.PELL,
    { escala: [0.88, 0.92, 1.05], pos: [0, 0.232, 0.218] }));
  p.push(prepararPeca(new THREE.SphereGeometry(0.030, 6, 4), NAS, CELDA_ATLES.PELL,
    { pos: [0, 0.255, 0.198] }));
  // barba curta per la barbeta i les galtes, i el bigot
  p.push(prepararPeca(new THREE.SphereGeometry(0.214, 10, 5, Math.PI / 2 - 1.30, 2.60, Math.PI * 0.58, Math.PI * 0.30),
    BARBA, CELDA_ATLES.PEL, { escala: [0.97, 1.05, 1.0], pos: C, soroll: 0.004, llavor: llav + 2 }));
  p.push(prepararPeca(new THREE.SphereGeometry(0.105, 8, 5), BARBA, CELDA_ATLES.PEL,
    { escala: [1.15, 0.85, 0.95], pos: [0, 0.115, 0.125], soroll: 0.006, llavor: llav + 3 }));
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.CapsuleGeometry(0.018, 0.055, 3, 6), BARBA, CELDA_ATLES.PEL,
      { rot: [0, 0, s * 1.15], pos: [s * 0.038, 0.188, 0.213] }));
  }
  // cabell curt per darrere i patilles (el mocador tapa la resta)
  p.push(prepararPeca(new THREE.SphereGeometry(0.212, 9, 5, Math.PI * 1.5 - 1.5, 3.0, Math.PI * 0.26, Math.PI * 0.36),
    CABELL, CELDA_ATLES.PEL, { pos: C, soroll: 0.004, llavor: llav + 4 }));
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.02, 0.09, 0.05), CABELL, CELDA_ATLES.PEL,
      { pos: [s * 0.192, 0.30, 0.06] }));
  }
  // mocador al cap, nugat al clatell (les orelles queden lliures)
  p.push(prepararPeca(new THREE.SphereGeometry(0.222, 12, 5, 0, Math.PI * 2, 0, Math.PI * 0.30), pal.mocador,
    CELDA_ATLES.TELA, { escala: [0.97, 1.08, 1.0], pos: C, soroll: 0.004, llavor: llav + 5, ombraBaix: 0.05 }));
  p.push(prepararPeca(new THREE.TorusGeometry(0.183, 0.016, 4, 14), pal.mocadorFosc, CELDA_ATLES.TELA,
    { rot: [Math.PI / 2 + 0.10, 0, 0], escala: [0.98, 1.0, 1.0], pos: [0, 0.385, 0.012] }));
  p.push(prepararPeca(new THREE.SphereGeometry(0.046, 6, 5), pal.mocadorFosc, CELDA_ATLES.TELA,
    { pos: [0, 0.37, -0.205] }));
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.05, 0.16, 0.014), pal.mocador, CELDA_ATLES.TELA,
      { rot: [0.35, 0, s * 0.30], pos: [s * 0.035, 0.285, -0.232] }));
  }
  cap.add(mallaDe(p, material, 'tomba_cap_crani'));

  /* expressions: malles xicotetes que s'encenen i s'apaguen */
  const ulls = {};
  const zU = 0.183;
  const pO = [];
  for (const s of [-1, 1]) {
    pO.push(prepararPeca(new THREE.SphereGeometry(0.036, 7, 5), ULL_BLANC, CELDA_ATLES.PELL,
      { escala: [1, 0.9, 0.5], pos: [s * 0.072, 0.285, zU] }));
    pO.push(prepararPeca(new THREE.SphereGeometry(0.020, 6, 4), IRIS, CELDA_ATLES.PELL,
      { escala: [1, 1, 0.5], pos: [s * 0.070, 0.283, zU + 0.016] }));
    pO.push(prepararPeca(new THREE.SphereGeometry(0.006, 4, 3), ULL_BLANC, CELDA_ATLES.PELL,
      { pos: [s * 0.064, 0.290, zU + 0.026] }));
  }
  ulls.oberts = mallaDe(pO, material, 'tomba_ulls_oberts');
  const pA = [];
  for (const s of [-1, 1]) {
    for (const inc of [0.42, -0.42]) {
      pA.push(prepararPeca(new THREE.CapsuleGeometry(0.0075, 0.034, 2, 4), BOCA, CELDA_ATLES.PELL,
        { rot: [0, 0, Math.PI / 2 + s * inc], pos: [s * 0.072, 0.285 + (inc > 0 ? 0.008 : -0.008), zU + 0.012] }));
    }
  }
  ulls.ai = mallaDe(pA, material, 'tomba_ulls_apretats');
  const pR = [];
  for (const s of [-1, 1]) {
    pR.push(prepararPeca(new THREE.TorusGeometry(0.026, 0.0075, 3, 8, Math.PI), BOCA, CELDA_ATLES.PELL,
      { pos: [s * 0.072, 0.276, zU + 0.012] }));
  }
  ulls.riu = mallaDe(pR, material, 'tomba_ulls_contents');
  const pD = [];
  for (const s of [-1, 1]) {
    pD.push(prepararPeca(new THREE.TorusGeometry(0.024, 0.0065, 3, 8, Math.PI), BOCA, CELDA_ATLES.PELL,
      { rot: [0, 0, Math.PI], pos: [s * 0.072, 0.292, zU + 0.012] }));
  }
  ulls.dorm = mallaDe(pD, material, 'tomba_ulls_tancats');

  const boques = {};
  const bN = [];
  bN.push(prepararPeca(new THREE.CapsuleGeometry(0.0085, 0.058, 2, 5), BOCA, CELDA_ATLES.PELL,
    { rot: [0, 0, Math.PI / 2], pos: [0, 0.160, 0.214] }));
  bN.push(prepararPeca(new THREE.CapsuleGeometry(0.010, 0.036, 2, 5), LLAVI, CELDA_ATLES.PELL,
    { rot: [0, 0, Math.PI / 2], pos: [0, 0.146, 0.212] }));
  boques.neutra = mallaDe(bN, material, 'tomba_boca_neutra');
  const bA = [];
  bA.push(prepararPeca(new THREE.BoxGeometry(0.080, 0.034, 0.018), BOCA, CELDA_ATLES.PELL, { pos: [0, 0.156, 0.212] }));
  bA.push(prepararPeca(new THREE.BoxGeometry(0.070, 0.013, 0.010), DENTS, CELDA_ATLES.OS, { pos: [0, 0.157, 0.221] }));
  boques.ai = mallaDe(bA, material, 'tomba_boca_ai');
  const bR = [];
  bR.push(prepararPeca(new THREE.TorusGeometry(0.046, 0.013, 3, 10, Math.PI), BOCA, CELDA_ATLES.PELL,
    { rot: [0, 0, Math.PI], pos: [0, 0.178, 0.208] }));
  bR.push(prepararPeca(new THREE.BoxGeometry(0.062, 0.012, 0.010), DENTS, CELDA_ATLES.OS, { pos: [0, 0.146, 0.222] }));
  boques.riu = mallaDe(bR, material, 'tomba_boca_riu');
  const bC = [];
  bC.push(prepararPeca(new THREE.SphereGeometry(0.036, 8, 6), BOCA, CELDA_ATLES.PELL,
    { escala: [1.15, 1.05, 0.45], pos: [0, 0.152, 0.206] }));
  bC.push(prepararPeca(new THREE.BoxGeometry(0.05, 0.010, 0.010), DENTS, CELDA_ATLES.OS, { pos: [0, 0.183, 0.214] }));
  boques.crit = mallaDe(bC, material, 'tomba_boca_crit');

  const celles = new THREE.Group();
  celles.name = 'tomba_celles';
  for (const s of [-1, 1]) {
    const cella = mallaDe([prepararPeca(new THREE.CapsuleGeometry(0.016, 0.062, 3, 6), BARBA, CELDA_ATLES.PEL,
      { rot: [0, 0, Math.PI / 2 - s * 0.16], soroll: 0.003, llavor: llav + 9 })], material, s > 0 ? 'tomba_cella_esq' : 'tomba_cella_dreta');
    cella.position.set(s * 0.076, 0.338, 0.190);
    cella.userData.costat = s;
    celles.add(cella);
  }

  for (const m of [...Object.values(ulls), ...Object.values(boques)]) cap.add(m);
  cap.add(celles);
  return { cap, ulls, boques, celles };
}

/* ───────────────────────────── els braços ───────────────────────────── */

function construirBrac(pal, s, material, llav) {
  const brac = new THREE.Group();
  brac.name = s > 0 ? 'tomba_brac_esq' : 'tomba_brac_dret';
  brac.position.set(s * X_ESPATLA, Y_ESPATLA, 0);
  const p = [];
  p.push(prepararPeca(new THREE.SphereGeometry(0.128, 8, 6), CAMISA, CELDA_ATLES.TELA,
    { escala: [1, 0.95, 0.95], soroll: 0.004, llavor: llav, ombraBaix: 0.10 }));
  p.push(prepararPeca(new THREE.CapsuleGeometry(0.106, 0.24, 3, 8), CAMISA, CELDA_ATLES.TELA,
    { pos: [0, -0.21, 0], soroll: 0.005, llavor: llav + 1, ombraBaix: 0.25 }));
  // l'armilla tapa l'espatla per damunt
  p.push(prepararPeca(new THREE.SphereGeometry(0.132, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.34), pal.armilla,
    CELDA_ATLES.TELA, { escala: [1.02, 0.9, 0.98] }));
  brac.add(mallaDe(p, material, `${brac.name}_mànega`));

  const colze = new THREE.Group();
  colze.name = `${brac.name}_colze`;
  colze.position.set(0, -LL_BRAC, 0);
  brac.add(colze);
  const pa = [];
  // mànega arromangada
  pa.push(prepararPeca(new THREE.CylinderGeometry(0.104, 0.098, 0.10, 10), CAMISA_OMBRA, CELDA_ATLES.TELA,
    { pos: [0, -0.02, 0], soroll: 0.006, llavor: llav + 2 }));
  pa.push(prepararPeca(new THREE.CapsuleGeometry(0.080, 0.20, 3, 7), PELL, CELDA_ATLES.PELL,
    { pos: [0, -0.19, 0], escala: [1, 1, 0.92], ombraBaix: 0.15 }));
  // el puny, gros
  pa.push(prepararPeca(new THREE.SphereGeometry(0.088, 8, 6), PELL, CELDA_ATLES.PELL,
    { escala: [0.95, 1.08, 0.92], pos: [0, -LL_AVANTBRAC, 0.008], soroll: 0.004, llavor: llav + 3 }));
  pa.push(prepararPeca(new THREE.CapsuleGeometry(0.026, 0.045, 3, 5), PELL_FOSCA, CELDA_ATLES.PELL,
    { rot: [0.5, 0, -s * 0.4], pos: [-s * 0.045, -LL_AVANTBRAC + 0.03, 0.065] }));
  colze.add(mallaDe(pa, material, `${brac.name}_avantbraç`));

  const canell = new THREE.Group();
  canell.name = `${brac.name}_canell`;
  canell.position.set(0, -LL_AVANTBRAC, 0.008);
  colze.add(canell);
  return { brac, colze, canell };
}

/* ───────────────────────────── les postures ───────────────────────────── */

const CLAUS_POSE = [
  'malucY', 'cosRx', 'cosRy', 'cosRz', 'capRx', 'capRy', 'capRz',
  'bEsqRx', 'bEsqRy', 'bEsqRz', 'cEsq', 'bDretRx', 'bDretRy', 'bDretRz', 'cDret',
  'gEsq', 'kEsq', 'gDret', 'kDret', 'pitjGarrot', 'cellesY', 'cellesRz',
];
function poseBuida() {
  const p = { garrot: 'ma', expr: 'neutra' };
  for (const k of CLAUS_POSE) p[k] = 0;
  return p;
}

/**
 * Angles de la traca: les dos mans damunt de les orelles. Trobats amb el model mateix
 * (`proves/gegants_r30v2.prova.mjs` comprova que el puny queda damunt de l'orella).
 */
const POSE_ORELLES = Object.freeze({ bRx: -2.00, bRy: -0.58, bRz: 0.23, c: -2.13, capRx: 0.16, cosRx: 0.10 });

function poseDe(nom, t, tp, reclutat) {
  const P = poseBuida();
  const respira = Math.sin(t * 1.7) * 0.006;
  switch (nom) {
    case 'caminar':
    case 'correr':
    case 'fugint': {
      const fuig = nom === 'fugint';
      const corre = nom !== 'caminar';
      const f = corre ? 1.25 : 0.82;
      const fi = t * f * Math.PI * 2;
      const s = Math.sin(fi);
      const c = Math.cos(fi);
      const amp = corre ? 0.46 : 0.32;
      P.gEsq = -amp * s;
      P.gDret = amp * s;
      P.kEsq = (corre ? 1.0 : 0.72) * Math.max(0, c);
      P.kDret = (corre ? 1.0 : 0.72) * Math.max(0, -c);
      P.cosRz = 0.045 * s;
      P.cosRx = reclutat ? 0.03 : (fuig ? 0.24 : corre ? 0.16 : 0.10);
      P.cosRy = 0.05 * s;
      P.capRx = reclutat ? -0.06 : (fuig ? -0.02 : -0.08);
      // fugint: gira el cap i mira arrere, cap a la traca
      P.capRy = fuig ? 0.42 + 0.05 * s : -0.05 * s + 0.08 * Math.sin(t * 0.35);
      P.bEsqRx = (fuig ? 0.75 : corre ? 0.55 : 0.30) * s;
      P.bEsqRz = fuig ? 0.30 : 0.12;
      P.cEsq = -0.25 - 0.25 * Math.max(0, -s);
      P.malucY = reclutat ? 0.012 * Math.abs(Math.sin(fi)) : 0;
      if (reclutat || corre) {
        P.garrot = 'espatla';
        P.bDretRx = -0.45 + 0.05 * s;
        P.bDretRz = -0.10;
        P.cDret = -1.95;
        P.expr = reclutat ? 'riu' : (fuig ? 'ai' : 'neutra');
      } else {
        P.garrot = 'ma';
        P.bDretRx = -0.22 - 0.20 * s;
        P.bDretRz = -0.14;
        P.cDret = -0.30 - 0.10 * Math.max(0, s);
        P.pitjGarrot = 0.10 * s;
      }
      break;
    }
    case 'aturat': {
      const tr = Math.sin(t * 38) * 0.012;
      P.gEsq = -0.22; P.kEsq = 0.46;
      P.gDret = -0.20; P.kDret = 0.44;
      P.cosRx = POSE_ORELLES.cosRx + tr * 0.5;
      P.cosRz = tr;
      P.capRx = POSE_ORELLES.capRx;
      P.capRz = Math.sin(t * 41) * 0.02;
      P.bEsqRx = POSE_ORELLES.bRx; P.bEsqRy = POSE_ORELLES.bRy; P.bEsqRz = POSE_ORELLES.bRz; P.cEsq = POSE_ORELLES.c;
      P.bDretRx = POSE_ORELLES.bRx; P.bDretRy = -POSE_ORELLES.bRy; P.bDretRz = -POSE_ORELLES.bRz; P.cDret = POSE_ORELLES.c;
      P.garrot = 'terra';
      P.expr = 'ai';
      P.cellesY = -0.012; P.cellesRz = 0.30;
      break;
    }
    case 'reclutat': {
      const bot = Math.abs(Math.sin(t * Math.PI * 2 * 1.4));
      P.malucY = 0.045 * bot;
      P.gEsq = -0.05 - 0.10 * bot; P.kEsq = 0.12 + 0.20 * bot;
      P.gDret = -0.05 - 0.10 * bot; P.kDret = 0.12 + 0.20 * bot;
      P.cosRx = -0.04;
      P.cosRz = 0.04 * Math.sin(t * Math.PI * 1.4);
      P.capRx = -0.14;
      P.capRz = 0.12 * Math.sin(t * Math.PI * 1.4);
      P.bDretRx = -2.70 + 0.10 * bot; P.bDretRz = -0.22; P.cDret = -0.30;
      P.bEsqRx = 0.25; P.bEsqRy = -0.86; P.bEsqRz = 0.50; P.cEsq = -1.40;   // la mà al maluc
      P.garrot = 'amunt';
      P.expr = 'riu';
      P.cellesY = 0.016;
      break;
    }
    case 'picar': {                    // atacar/especial: pica a terra amb el garrot (com un BU)
      const cicle = (t * 0.9) % 1;
      const puja = cicle < 0.55 ? suau(cicle / 0.55) : 1 - suau((cicle - 0.55) / 0.09);
      P.bDretRx = -0.30 - 0.55 * puja; P.bDretRz = -0.16; P.cDret = -0.35 - 0.25 * puja;
      P.pitjGarrot = 0.0;
      P.garrot = 'ma';
      P.gEsq = -0.45 * puja; P.kEsq = 0.70 * puja;
      P.cosRx = 0.04 + (cicle > 0.55 && cicle < 0.75 ? 0.14 : 0);
      P.capRx = -0.10;
      P.bEsqRx = -0.20; P.bEsqRz = 0.35; P.cEsq = -0.60;
      P.expr = 'crit';
      P.cellesY = -0.008; P.cellesRz = 0.22;
      break;
    }
    case 'ferit': {                    // un BU normal quasi no el mou: un sobresalt i prou
      const x = Math.exp(-tp * 5);
      P.cosRx = -0.16 * x;
      P.capRx = -0.12 * x;
      P.bEsqRx = -0.30 * x; P.bEsqRz = 0.20 + 0.25 * x; P.cEsq = -0.4 * x;
      P.bDretRx = -0.22; P.bDretRz = -0.14; P.cDret = -0.30;
      P.garrot = reclutat ? 'espatla' : 'ma';
      if (reclutat) { P.bDretRx = -0.45; P.bDretRz = -0.10; P.cDret = -1.95; }
      P.expr = x > 0.25 ? 'ai' : (reclutat ? 'riu' : 'neutra');
      break;
    }
    case 'dorm':
    case 'repos':
    default: {
      P.malucY = respira;
      P.cosRz = 0.018 * Math.sin(t * 0.9);
      P.capRy = 0.20 * Math.sin(t * 0.33);
      P.capRx = nom === 'dorm' ? 0.30 : -0.02 + Math.sin(t * 1.7) * 0.01;
      P.bEsqRx = 0.04 * Math.sin(t * 1.7); P.bEsqRz = 0.13; P.cEsq = -0.22;
      P.gEsq = 0.02; P.gDret = -0.02;
      if (reclutat) {
        P.garrot = 'espatla';
        P.bDretRx = -0.45; P.bDretRz = -0.10; P.cDret = -1.95;
        P.expr = nom === 'dorm' ? 'dorm' : 'riu';
      } else {
        P.garrot = 'ma';
        P.bDretRx = -0.24; P.bDretRz = -0.15; P.cDret = -0.30;
        P.expr = nom === 'dorm' ? 'dorm' : 'neutra';
      }
      break;
    }
  }
  return P;
}

/** De l'animació del motor a la postura del gegant. */
function posturaDeAnim(anim) {
  switch (anim) {
    case ANIM.CAMINAR: case ANIM.PORTAR: return 'caminar';
    case ANIM.CORRER: return 'correr';
    case ANIM.FUGIR: return 'fugint';
    case ANIM.ESTABORNIT: case ANIM.ATORDIT: case ANIM.PENJAT: return 'aturat';
    case ANIM.CELEBRAR: return 'reclutat';
    case ANIM.ATACAR: case ANIM.ESPECIAL: case ANIM.CAVAR: case ANIM.TREBALLAR:
    case ANIM.DISPARAR: case ANIM.ENTRENAR: return 'picar';
    case ANIM.FERIT: case ANIM.PLORAR: return 'ferit';
    case ANIM.DORMIR: return 'dorm';
    default: return 'repos';
  }
}

const DURADA_MESCLA = Object.freeze({ aturat: 0.28, reclutat: 0.35, picar: 0.18, ferit: 0.10, fugint: 0.25 });
/** Quant es tapa les orelles quan l'actor B15-02 rep un impacte nou de pirotècnia (art, no joc). */
const DURADA_SUST = 1.6;
/** 2.0.3 · caselles que pot lliscar l'entitat durant el sobresalt d'un impacte abans que les cames es moguen. */
export const LLISCA_MAX = 0.25;

/* ───────────────────────────── el gegant ───────────────────────────── */

/**
 * Crea Tombatossals.
 * @param {object} [opcions]
 * @param {number} [opcions.variant=0] 0 faixa morada · 1 negra · 2 roja
 * @param {boolean} [opcions.reclutat=false] comença ja del nostre costat
 * @param {object} [equilibri] `equilibri.herois.tombatossals = { alcada, radi }` (opcional)
 */
export function crearTombatossals({ variant = 0, reclutat: reclutatInici = false } = {}, equilibri = {}) {
  const conf = equilibri?.herois?.tombatossals || equilibri?.monstres?.tombatossals;
  const alcada = conf?.alcada ?? ALCADA_TOMBATOSSALS;
  const radi = conf?.radi ?? RADI_TOMBATOSSALS;
  const idx = Math.abs(Math.round(Number(variant) || 0)) % VARIANTS.length;
  const pal = VARIANTS[idx];
  const llav = 7 + idx * 11;

  const material = obtenirMaterialCriatura().clone();
  material.name = 'mat_tombatossals';

  const grup = new THREE.Group();
  grup.name = 'tombatossals';
  grup.userData.tombatossals = { versio: VERSIO_TOMBATOSSALS, variant: idx };

  const maluc = new THREE.Group();
  maluc.name = 'tomba_maluc';
  maluc.position.y = Y_MALUC;
  grup.add(maluc);

  const camaEsq = construirCama(pal, 1, material, llav + 1);
  const camaDreta = construirCama(pal, -1, material, llav + 2);
  maluc.add(camaEsq.cuixa, camaDreta.cuixa);

  const cos = new THREE.Group();
  cos.name = 'tomba_cos';
  maluc.add(cos);
  cos.add(construirTors(pal, material, llav + 3));
  const caps = construirCap(pal, material, llav + 4);
  cos.add(caps.cap);
  const bracEsq = construirBrac(pal, 1, material, llav + 5);
  const bracDret = construirBrac(pal, -1, material, llav + 6);
  cos.add(bracEsq.brac, bracDret.brac);

  // el garrot: el de la mà i el de terra comparteixen geometria
  const geomGarrot = geometriaGarrot();
  const garrotMa = new THREE.Mesh(geomGarrot, material);
  garrotMa.name = 'tomba_garrot';
  garrotMa.castShadow = true;
  garrotMa.rotation.x = Math.PI / 2;
  bracDret.canell.add(garrotMa);
  const garrotTerra = new THREE.Group();
  garrotTerra.name = 'tomba_garrot_terra';
  garrotTerra.position.set(-0.56, 0.04, 0.30);
  garrotTerra.rotation.y = -0.55;
  const garrotTerraMalla = new THREE.Mesh(geomGarrot, material);
  garrotTerraMalla.name = 'tomba_garrot_caigut';
  garrotTerraMalla.castShadow = true;
  garrotTerra.add(garrotTerraMalla);
  garrotTerra.visible = false;
  grup.add(garrotTerra);

  const escala = alcada / ALCADA_TOMBATOSSALS;
  if (Math.abs(escala - 1) > 1e-4) grup.scale.setScalar(escala);

  /* ── estat ── */
  let temps = 0;
  let reclutat = !!reclutatInici;
  let postura = 'repos';
  let tPostura = 10;
  let instantania = null;
  let poseActual = poseDe('repos', 0, 10, reclutat);
  let caiguda = 0;                 // 0 garrot a la mà · 1 garrot estés a terra
  let forcada = null;              // { postura, resta, resoldre }
  let posAnt = null;               // 2.0.3: última posició de l'entitat (anti-lliscament)
  let impactesVistos = null;       // B15-02: quants impactes de pirotècnia hem vist ja
  let flashTemps = 0;
  let expressioActual = 'neutra';
  const _mG = new THREE.Matrix4();
  const _invG = new THREE.Matrix4();
  const _pG = new THREE.Vector3();
  const _eixG = new THREE.Vector3();

  function posarExpressio(nom, parpelleja = false) {
    const ulls = parpelleja && nom === 'neutra' ? 'dorm' : ({ neutra: 'oberts', ai: 'ai', riu: 'riu', dorm: 'dorm', crit: 'oberts' })[nom] || 'oberts';
    for (const [k, m] of Object.entries(caps.ulls)) m.visible = k === ulls;
    const boca = ({ neutra: 'neutra', ai: 'ai', riu: 'riu', dorm: 'neutra', crit: 'crit' })[nom] || 'neutra';
    for (const [k, m] of Object.entries(caps.boques)) m.visible = k === boca;
    expressioActual = nom;
  }

  function posarCama(cama, g, k) {
    cama.cuixa.rotation.x = g;
    cama.genoll.rotation.x = k;
    cama.turmell.rotation.x = -(g + k);     // el peu sempre pla
  }
  const baixada = (g, k) => LL_CUIXA * (1 - Math.cos(g)) + LL_CANYELLA * (1 - Math.cos(g + k));

  function aplicarPose(P) {
    const enTerra = Math.min(baixada(P.gEsq, P.kEsq), baixada(P.gDret, P.kDret));
    maluc.position.y = Y_MALUC - enTerra + P.malucY;
    posarCama(camaEsq, P.gEsq, P.kEsq);
    posarCama(camaDreta, P.gDret, P.kDret);
    cos.rotation.set(P.cosRx, P.cosRy, P.cosRz);
    caps.cap.rotation.set(P.capRx, P.capRy, P.capRz);
    bracEsq.brac.rotation.set(P.bEsqRx, P.bEsqRy, P.bEsqRz, 'XZY');
    bracEsq.colze.rotation.x = P.cEsq;
    bracDret.brac.rotation.set(P.bDretRx, P.bDretRy, P.bDretRz, 'XZY');
    bracDret.colze.rotation.x = P.cDret;
    caps.celles.position.y = P.cellesY;
    for (const cella of caps.celles.children) cella.rotation.z = cella.userData.costat * P.cellesRz;

    // el garrot: a la mà (bastó), a l'espatla, alçat, o a terra
    const estat = P.garrot;
    const pitch = P.cosRx + P.bDretRx + P.cDret;
    let objectiuEix;
    if (estat === 'espatla') objectiuEix = -Math.PI / 2 - 0.85;
    else if (estat === 'amunt') objectiuEix = -Math.PI / 2;
    else objectiuEix = -Math.PI / 2 + 0.06 + P.pitjGarrot;
    bracDret.canell.rotation.set(objectiuEix - pitch, 0, -P.bDretRz * 0.85);
    const agafa = AGAFADA[estat] ?? AGAFADA.ma;
    garrotMa.position.set(0, 0, -agafa);
    if (estat === 'ma') {
      // de bastó, el garrot llisca dins del puny perquè la punta toque terra (ni la travessa ni sura)
      grup.updateMatrixWorld(true);
      _invG.copy(grup.matrixWorld).invert();
      _mG.multiplyMatrices(_invG, bracDret.canell.matrixWorld);
      _pG.setFromMatrixPosition(_mG);
      _eixG.set(0, 0, 1).transformDirection(_mG);
      if (_eixG.y > 0.35) garrotMa.position.z = -clamp((_pG.y - 0.004) / _eixG.y, 0.30, AGAFADA.ma + 0.15);
    }
    garrotMa.visible = estat !== 'terra';
    garrotTerra.visible = estat === 'terra';
    // la caiguda: s'alça vertical on el tenia i cau de costat, amb un botet
    const c = clamp(caiguda, 0, 1);
    let ang = (Math.PI / 2 - 0.045) * (c * c);
    if (c > 0.82) ang -= Math.sin(((c - 0.82) / 0.18) * Math.PI) * 0.06;
    garrotTerra.rotation.z = ang;

    posarExpressio(P.expr, P.parpelleja);
  }

  function mesclar(a, b, w) {
    const r = { garrot: w < 0.5 ? a.garrot : b.garrot, expr: w < 0.5 ? a.expr : b.expr };
    for (const k of CLAUS_POSE) r[k] = a[k] + (b[k] - a[k]) * w;
    return r;
  }

  function canviarPostura(nova) {
    if (nova === postura) return;
    instantania = { ...poseActual };
    postura = nova;
    tPostura = 0;
  }

  function actualitzar(dt = 0, entitat = null) {
    const pas = clamp(Number(dt) || 0, 0, 0.25);
    temps += pas;
    tPostura += pas;
    if (entitat && typeof entitat.reclutat === 'boolean') reclutat = entitat.reclutat;
    // l'actor de joc B15-02 guarda l'estat a entitat.dades (no toca entitat.anim)
    const dades = entitat?.dades && typeof entitat.dades === 'object' ? entitat.dades : null;
    // 2.0.3: quant s'ha mogut l'entitat des de l'últim fotograma (un salt de més de 3 caselles és un teletransport i no compta)
    let despl = 0;
    if (entitat && Number.isFinite(entitat.x) && Number.isFinite(entitat.z)) {
      if (posAnt) { despl = Math.hypot(entitat.x - posAnt.x, entitat.z - posAnt.z); if (despl > 3) despl = 0; }
      posAnt = { x: entitat.x, z: entitat.z };
    }
    if (dades?.estat === 'reclutat') reclutat = true;
    if (dades && Array.isArray(dades.impactes)) {
      const n = dades.impactes.length;
      if (impactesVistos !== null && n > impactesVistos && !forcada) {
        forcada = { postura: 'aturat', resta: DURADA_SUST, resoldre: null, origen: 'impacte', llisca: 0 };
      }
      impactesVistos = n;
    }

    let nova;
    if (forcada) {
      if (forcada.origen === 'impacte') {
        forcada.llisca += despl;
        if (forcada.llisca > LLISCA_MAX) forcada.resta = 0;   // 2.0.3: ja corre → que es moguen les cames
      }
      forcada.resta -= pas;
      nova = forcada.postura;
      if (forcada.resta <= 0) {
        const f = forcada;
        forcada = null;
        f.resoldre?.();
      }
    }
    if (!nova) {
      nova = posturaDeAnim(entitat?.anim || ANIM.REPOS);
      // l'estat de l'actor només mana quan el motor no demana res especial (repòs, caminar o córrer)
      const lliure = nova === 'repos' || nova === 'caminar' || nova === 'correr';
      if (lliure && dades?.estat === 'fugint') nova = dades.fugida?.bloquejada ? 'aturat' : 'fugint';
      else if (lliure && dades?.estat === 'alCau') nova = 'aturat';
    }
    canviarPostura(nova);

    const objectiu = poseDe(postura, temps, tPostura, reclutat);
    objectiu.parpelleja = (temps % 3.7) < 0.12;
    const w = instantania ? suau(tPostura / (DURADA_MESCLA[postura] ?? 0.22)) : 1;
    poseActual = instantania && w < 1 ? mesclar(instantania, objectiu, w) : objectiu;
    poseActual.parpelleja = objectiu.parpelleja;
    if (w >= 1) instantania = null;

    // el garrot cau quan la traca l'atura, i torna a la mà quan passa
    if (postura === 'aturat') caiguda = Math.min(1, caiguda + pas / 0.45);
    else caiguda = 0;
    aplicarPose(poseActual);

    if (flashTemps > 0) {
      flashTemps -= pas;
      const k = Math.max(0, flashTemps / 0.18);
      material.emissiveIntensity = 0.4 + 1.2 * k;
      if (flashTemps <= 0) { material.emissive.setHex(0x000000); material.emissiveIntensity = 0; }
    }
    return { postura, reclutat, garrot: poseActual.garrot, expressio: expressioActual };
  }

  /**
   * Postura congelada, sense mescla (fitxa, proves, vinyetes).
   * @param {'caminar'|'aturat'|'reclutat'|'repos'|'correr'|'fugint'|'picar'|'ferit'|'dorm'} nom
   * @param {number} [fase=0] 0..1 dins del cicle (caminar: el pas; reclutat: el bot)
   */
  function posar(nom = 'repos', fase = 0, { reclutat: rec = null } = {}) {
    if (typeof rec === 'boolean') reclutat = rec;
    if (nom === 'reclutat') reclutat = true;
    const periodes = { caminar: 1 / 0.82, correr: 1 / 1.25, fugint: 1 / 1.25, reclutat: 1 / 1.4, picar: 1 / 0.9, aturat: 0.5, repos: 4, dorm: 4, ferit: 1 };
    temps = (Number(fase) || 0) * (periodes[nom] ?? 1);
    postura = nom;
    tPostura = nom === 'ferit' ? temps : 10;
    instantania = null;
    caiguda = nom === 'aturat' ? 1 : 0;
    poseActual = poseDe(nom, temps, tPostura, reclutat);
    aplicarPose(poseActual);
    grup.updateMatrixWorld(true);
    return { postura, reclutat, garrot: poseActual.garrot };
  }

  function forcarDurant(nom, durada) {
    if (forcada) forcada.resoldre?.();
    return new Promise((resoldre) => {
      forcada = { postura: nom, resta: Number.isFinite(durada) ? Math.max(0.05, durada) : Infinity, resoldre };
    });
  }
  /** La traca: es tapa les orelles durant `durada` s (Infinity = fins a `forcar(null)`). */
  const aturar = ({ durada = 2.0 } = {}) => forcarDurant('aturat', durada);
  /** Ja és dels nostres: celebra `durada` s i després porta el garrot a l'espatla. */
  const reclutar = ({ durada = 2.4 } = {}) => { reclutat = true; return forcarDurant('reclutat', durada); };
  /** Força una postura (o `null` per a tornar a obeir `entitat.anim`). */
  function forcar(nom = null) {
    if (!nom) { const f = forcada; forcada = null; f?.resoldre?.(); return Promise.resolve(); }
    return forcarDurant(nom, Infinity);
  }

  const _inv = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  /** Punts útils en coordenades de l'objecte (mans, orelles, garrot). */
  function punts() {
    grup.updateMatrixWorld(true);
    _inv.copy(grup.matrixWorld).invert();
    const local = (obj, x = 0, y = 0, z = 0) => _p.set(x, y, z).applyMatrix4(obj.matrixWorld).applyMatrix4(_inv).clone();
    const garrot = garrotMa.visible ? garrotMa : garrotTerraMalla;
    return {
      maEsq: local(bracEsq.canell),
      maDreta: local(bracDret.canell),
      orellaEsq: local(caps.cap, ORELLA[0], ORELLA[1], ORELLA[2]),
      orellaDreta: local(caps.cap, -ORELLA[0], ORELLA[1], ORELLA[2]),
      garrotPunta: local(garrot, 0, 0, 0),
      garrotPom: local(garrot, 0, LL_GARROT - 0.04, 0),
    };
  }

  function flash(color = 0xfff0c8) {
    material.emissive = new THREE.Color(color);
    material.emissiveIntensity = 1.4;
    flashTemps = 0.18;
  }

  function destruir() {
    const vistes = new Set();
    grup.traverse((o) => {
      if (o.isMesh && o.geometry && !vistes.has(o.geometry)) { vistes.add(o.geometry); o.geometry.dispose(); }
    });
    material.dispose();
  }

  posar('repos', 0);

  return {
    objecte: grup,
    alcada,
    radi,
    actualitzar,
    posar,
    aturar,
    reclutar,
    forcar,
    punts,
    flash,
    destruir,
    alliberar: destruir,
    get postura() { return postura; },
    get reclutat() { return reclutat; },
    set reclutat(v) { reclutat = !!v; },
    get garrot() { return poseActual.garrot; },
    get expressio() { return expressioActual; },
    get estat() { return { postura, reclutat, garrot: poseActual.garrot, expressio: expressioActual, forcada: forcada?.postura ?? null }; },
    parts: {
      maluc, cos, cap: caps.cap, celles: caps.celles, ulls: caps.ulls, boques: caps.boques,
      bracEsq: bracEsq.brac, colzeEsq: bracEsq.colze, bracDret: bracDret.brac, colzeDret: bracDret.colze,
      canellDret: bracDret.canell, camaEsq: camaEsq.cuixa, camaDreta: camaDreta.cuixa,
      garrot: garrotMa, garrotTerra,
    },
    materials: { cos: material },
  };
}

/** Res compartit a alliberar: cada gegant duu el seu material i les seues geometries. */
export function alliberarTombatossals() {}

export default {
  crearTombatossals, alliberarTombatossals, ALCADA_TOMBATOSSALS, RADI_TOMBATOSSALS,
  VERSIO_TOMBATOSSALS, POSTURES_TOMBATOSSALS,
};
