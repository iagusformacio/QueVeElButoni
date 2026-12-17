/**
 * torxes.js — Torxes de ferro forjat a les parets colonitzades (`(x·31 + z·17) % 3 === 0`).
 * Màxim 12 `PointLight` càlides (#FFB060) pròximes a càmera (6 en baixa) + ombra suau + FX foc.
 */

import * as THREE from 'three';
import { EV, TERRENY, BANDOL, ALT_MUR } from '../nucli/contracte.js';
import { PilaInstancies } from './instancies.js';

const MAX_LLUMS_ALTA = 7;
/** Les ombres van sobre la llum direccional suau 1024×1024 per mantindre FPS alts. */
const TORXES_AMB_OMBRA = 0;
const MAX_LLUMS_BAIXA = 4;
const RETRET_ART = 1.5;
const INTERVAL_ORDRE = 0.2; // cada quant es reordenen les llums
/** R-13: màxim de torxes amb sprites (2 plans per torxa). */
const MAX_FOCS = 200;

/** Regla determinista: esta paret porta torxa? */
export function tocaTorxa(x, z) {
  return ((x * 31 + z * 17) >>> 0) % 3 === 0;
}

/** Crea el sistema de torxes. */
export function crearTorxes(ctx, { escenaCtl }) {
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;
  const mapa = ctx.mapa;
  const AMPLADA = mapa?.amplada ?? 48;
  const ALCADA = mapa?.alcada ?? 48;

  // D2: els dos grups arrel de les torxes porten el seu mòdul a `userData.modul`.
  const grup = new THREE.Group();
  grup.name = 'torxes';
  grup.userData.modul = 'torxes';
  arrel.add(grup);
  const grupLlums = new THREE.Group();
  grupLlums.name = 'llums';
  grupLlums.userData.modul = 'torxes'; // les llums no dibuixen: han de sumar 0 crides
  arrel.add(grupLlums);

  // R-13: els sprites del foc pengen del grup de les torxes. No és un arrel nou
  // (D2 ja va comptar els arrels d'este fitxer i no es toquen).
  const grupFoc = new THREE.Group();
  grupFoc.name = 'foc';
  grupFoc.renderOrder = 2;
  grup.add(grupFoc);

  /* ── materials i piles ── */

  const matPal = new THREE.MeshLambertMaterial({ color: 0x3f2c1d, flatShading: true });
  const matFlama = new THREE.MeshBasicMaterial({ color: 0xffb060, fog: false });
  const matBraserol = new THREE.MeshLambertMaterial({ color: 0x5a4a3a, flatShading: true });

  // V-02: ombra suau davall del braserol de cada torxa (1 sola InstancedMesh, 0 llums extra).
  function crearTexturaOmbraSuau() {
    const M = 32;
    const dades = new Uint8Array(M * M * 4);
    for (let y = 0; y < M; y++) {
      const ny = (2 * y) / (M - 1) - 1;
      for (let x = 0; x < M; x++) {
        const nx = (2 * x) / (M - 1) - 1;
        const r = Math.min(1, Math.hypot(nx, ny));
        const a = Math.pow(1 - r, 2.1);
        const i = (y * M + x) * 4;
        dades[i] = 12;
        dades[i + 1] = 7;
        dades[i + 2] = 20;
        dades[i + 3] = Math.round(135 * a);
      }
    }
    const tex = new THREE.DataTexture(dades, M, M, THREE.RGBAFormat);
    tex.name = 'tex_ombra_torxa';
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }
  const texOmbraTorxa = crearTexturaOmbraSuau();
  const matOmbraTorxa = new THREE.MeshBasicMaterial({
    map: texOmbraTorxa,
    transparent: true,
    depthWrite: false,
    fog: true,
  });
  matOmbraTorxa.name = 'mat_ombra_torxa';
  const geoOmbraTorxa = new THREE.PlaneGeometry(0.95, 0.95);
  geoOmbraTorxa.rotateX(-Math.PI / 2);
  /** @type {Map<string, number>} */
  const ombresTorxa = new Map();

  const geoPal = new THREE.CylinderGeometry(0.045, 0.06, 0.46, 5);
  geoPal.translate(0, 0.1, 0);
  const geoFlama = new THREE.ConeGeometry(0.11, 0.3, 5);
  geoFlama.translate(0, 0.45, 0);
  const geoBras = new THREE.CylinderGeometry(0.1, 0.06, 0.08, 6);

  /** @type {Map<string, PilaInstancies>} */
  const piles = new Map();
  /** @type {PilaInstancies|null} pila del model de l'ART */
  let pilaArt = null;
  let plantillaArt = null;
  let artBuscada = false;

  /** @type {Map<string, {clau: string, x: number, z: number, girs: number, slot: number}>} */
  const colLocades = new Map();
  /** @type {THREE.SpotLight[]} focus que projecten ombra de veritat (V-01b) */
  const focosOmbra = [];
  /** Torxes ordenades per distància a la càmera (últim repartiment). */
  let ordenadesActuals = [];

  /** @type {THREE.PointLight[]} */
  const llums = [];
  const _punt = new THREE.Vector3();
  let tempsOrdre = 0;
  let reintentArt = 0;
  let t = 0;
  /** Pressupost de llums reals (el pot baixar el motor si hi ha llums de sala). */
  let pressupost = null;
  /** Últim topall aplicat, per a detectar canvis (qualitat o pressupost). */
  let ultimMax = -1;

  function obtenirPila(nom, geometria, material) {
    const vella = piles.get(nom);
    if (vella) return vella;
    const pila = new PilaInstancies({
      geometria,
      material,
      capacitat: 64,
      pare: grup,
      colors: false,
      nom: `torxa_${nom}`,
    });
    piles.set(nom, pila);
    return pila;
  }

  /* ───────────────── R-13: capa de FX del foc (sprites) ───────────────── */

  /** @type {PilaInstancies|null} */
  let pilaFoc = null;
  let texturaFoc = null;
  let texturaPropia = false;
  let geoFoc = null;
  let matFoc = null;
  /** Si la textura externa és l'atlas 4×4 d'IMG-17, la recorrem per vinyetes. */
  let atlasFoc = null;
  /** @type {Map<string, {slots: number[], fase: number, x: number, z: number, escala: number}>} */
  const sprites = new Map();
  const _colorFoc = new THREE.Color();

  /**
   * Pinta una flama de 64×64 en codi. És una gota de calor: groga al nucli,
   * taronja al mig, roja a la punta, i s'estreta cap amunt. Porta gra de
   * pintura (no soroll fi) perquè no semble un degradat digital.
   */
  function crearTexturaFlama(llavor = 1337) {
    const M = 64;
    const dades = new Uint8Array(M * M * 4);
    let s = llavor >>> 0;
    const atzar = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let y = 0; y < M; y++) {
      const vy = 1 - (2 * y) / (M - 1);           // +1 a dalt, −1 a baix
      for (let x = 0; x < M; x++) {
        const nx = (2 * x) / (M - 1) - 1;
        // amplada: ampla a baix, punxeguda a dalt
        const ample = 0.62 * Math.pow(1 - Math.max(0, vy) * 0.92, 0.85);
        const dist = (nx * nx) / Math.max(0.02, ample * ample)
          + Math.pow((vy - 0.05) / 0.95, 2);
        let calor = Math.max(0, 1 - dist);
        const gra = (atzar() - 0.5) * 0.22;
        calor = Math.max(0, Math.min(1, Math.pow(calor, 0.75) + gra * calor));
        const nucli = Math.pow(calor, 2.2);
        const i = (y * M + x) * 4;
        dades[i] = 255;
        dades[i + 1] = Math.round(110 + 120 * nucli + 40 * calor);
        dades[i + 2] = Math.round(20 + 150 * nucli * calor);
        dades[i + 3] = Math.round(255 * Math.pow(calor, 0.9));
      }
    }
    const tex = new THREE.DataTexture(dades, M, M, THREE.RGBAFormat);
    tex.name = 'tex_flama_procedural';
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  /** Crea (una sola volta) la textura i la pila dels sprites. */
  function assegurarFoc() {
    if (pilaFoc) return pilaFoc;
    const externa = ctx.recursos?.foc ?? null;
    if (externa && externa.isTexture) {
      texturaFoc = externa;          // l'atlas d'IMG-17, si el motor el passa
      texturaPropia = false;
      // IMG-17 són 16 vinyetes en una graella de 4×4; si el motor diu que la
      // textura és una vinyeta sola (`focVinyetes: 1`), no es parteix.
      const v = Math.max(1, Math.round(ctx.recursos?.focVinyetes ?? 16));
      atlasFoc = v > 1 ? { cols: 4, files: Math.max(1, Math.round(v / 4)) } : null;
    } else {
      texturaFoc = crearTexturaFlama();
      texturaPropia = true;
    }
    geoFoc = new THREE.PlaneGeometry(0.34, 0.52);
    if (atlasFoc) vinyetaUV(0);
    matFoc = new THREE.MeshBasicMaterial({
      map: texturaFoc,
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    });
    matFoc.name = 'mat_foc_torxa';
    pilaFoc = new PilaInstancies({
      geometria: geoFoc,
      material: matFoc,
      capacitat: 64,
      pare: grupFoc,
      colors: true,
      nom: 'foc_torxes',
    });
    return pilaFoc;
  }

  /** Retalla les UV del pla a una de les 16 vinyetes de l'atlas d'IMG-17. */
  function vinyetaUV(index) {
    if (!geoFoc || !atlasFoc) return;
    const { cols, files } = atlasFoc;
    const cx = ((index % cols) + cols) % cols;
    const cy = Math.floor(index / cols) % files;
    const u0 = cx / cols;
    const v0 = 1 - (cy + 1) / files;
    const du = 1 / cols;
    const dv = 1 / files;
    const uv = geoFoc.attributes.uv;
    uv.setXY(0, u0, v0 + dv);
    uv.setXY(1, u0 + du, v0 + dv);
    uv.setXY(2, u0, v0);
    uv.setXY(3, u0 + du, v0);
    uv.needsUpdate = true;
  }

  /**
   * Afig els dos plans encreuats d'una torxa (una creu = es veu de qualsevol
   * angle sense haver de girar-la cap a la càmera cada fotograma).
   */
  function posarFoc(clau, x, z) {
    if (sprites.has(clau) || sprites.size >= MAX_FOCS) return;
    const pila = assegurarFoc();
    const fase = (x * 2.7 + z * 5.3) % (Math.PI * 2);
    const escala = 0.92 + ((Math.round(x * 7 + z * 13) % 10) + 10) % 10 / 50;
    const a = pila.afegir();
    const b = pila.afegir();
    const brasa = pila.afegir();
    sprites.set(clau, { slots: [a, b, brasa], fase, x, z, escala });
    const y = ALT_MUR * 0.55 + 0.52;
    pila.posar(a, x, y, z, escala, fase);
    pila.posar(b, x, y, z, escala, fase + Math.PI / 2);
    pila.posar(brasa, x, y, z, 0.01, fase);
  }

  function llevarFoc(clau) {
    const f = sprites.get(clau);
    if (!f || !pilaFoc) return;
    pilaFoc.alliberar(f.slots[0]);
    pilaFoc.alliberar(f.slots[1]);
    pilaFoc.alliberar(f.slots[2]);
    sprites.delete(clau);
  }

  /**
   * El parpelleig dels sprites: creixen i s'encongen, ballen un poc en vertical,
   * giren lents i canvien de to (groc de nucli → brasa roja). Cada torxa té la
   * seua fase, així que no van totes alhora.
   */
  function actualitzarFoc() {
    if (!pilaFoc || !sprites.size) return;
    // Amb l'atlas d'IMG-17: 12 vinyetes per segon, en bucle de 16.
    if (atlasFoc) vinyetaUV(Math.floor(t * 12) % (atlasFoc.cols * atlasFoc.files));
    for (const f of sprites.values()) {
      const pols = Math.sin(t * 11.3 + f.fase) * 0.6 + Math.sin(t * 27.1 + f.fase * 1.7) * 0.4;
      const aire = Math.sin(t * 3.2 + f.fase) * 0.038;
      const escala = f.escala * (1.06 + pols * 0.18);
      const y = ALT_MUR * 0.55 + 0.52 + pols * 0.022;
      const gir = t * 0.55 + f.fase;
      pilaFoc.posar(f.slots[0], f.x + aire, y, f.z, escala, gir);
      pilaFoc.posar(f.slots[1], f.x, y - 0.04, f.z, escala * 0.81, gir + Math.PI / 2);
      const k = 0.5 + pols * 0.5;
      _colorFoc.setRGB(1, 0.62 + k * 0.26, 0.26 + k * 0.30);
      pilaFoc.color(f.slots[0], _colorFoc);
      // Nucli de mel i llengua exterior rogenca, dins de la mateixa pila.
      _colorFoc.setRGB(1, 0.31 + k * 0.19, 0.065 + k * 0.09);
      pilaFoc.color(f.slots[1], _colorFoc);
      // Una brasa per torxa puja i s'apaga sense afegir llums ni crides de dibuix.
      const vida = (t * 0.84 + f.fase) % 1;
      const mida = 0.115 * Math.sin(vida * Math.PI);
      pilaFoc.posar(f.slots[2], f.x + aire + vida * 0.11, y + 0.13 + vida * 0.48,
        f.z + aire * 2, mida, gir);
      pilaFoc.color(f.slots[2], _colorFoc);
    }
    pilaFoc.marcar();
  }

  /** Intenta aconseguir el model de torxa de l'ART (una sola vegada). */
  function provarArt() {
    if (plantillaArt) return true;
    if (artBuscada) return false;
    const art = ctx.serveis?.obtenir?.('art') ?? null;
    if (!art || typeof art.crearMoble !== 'function') return false;
    let obj = null;
    try {
      obj = art.crearMoble('torxa') ?? null;
    } catch (err) {
      obj = null;
    }
    artBuscada = true;
    if (!obj) return false;
    if (obj.isMesh) {
      plantillaArt = obj;
      pilaArt = new PilaInstancies({
        geometria: obj.geometry,
        material: Array.isArray(obj.material) ? obj.material[0] : obj.material,
        capacitat: 64,
        pare: grup,
        colors: false,
        nom: 'torxa_art',
      });
    } else {
      plantillaArt = obj;
      pilaArt = null; // grups: es clonen
    }
    // Les que ja hi havia s'han de tornar a col·locar amb el model bo.
    refrescarTot();
    return true;
  }

  /** Col·loca una torxa en una paret. */
  function colLocarModel(clau, x, z, gir) {
    if (plantillaArt && pilaArt) {
      const slot = pilaArt.afegir();
      pilaArt.posar(slot, x, ALT_MUR * 0.55, z, 1, gir);
      colLocades.set(clau, { clau, x, z, girs: gir, slot, pila: 'art' });
      return;
    }
    if (plantillaArt) {
      const obj = plantillaArt.clone(true);
      obj.position.set(x, ALT_MUR * 0.55, z);
      obj.rotation.y = gir;
      grup.add(obj);
      colLocades.set(clau, { clau, x, z, girs: gir, slot: -1, objecte: obj, pila: 'art' });
      return;
    }
    // Suplent propi: pal, braserol i flama (tres instàncies, dos draw calls).
    const pal = obtenirPila('pal', geoPal, matPal);
    const bras = obtenirPila('braserol', geoBras, matBraserol);
    const flama = obtenirPila('flama', geoFlama, matFlama);
    const sp = pal.afegir();
    const sb = bras.afegir();
    const sf = flama.afegir();
    pal.posar(sp, x, ALT_MUR * 0.55, z, 1, gir);
    bras.posar(sb, x, ALT_MUR * 0.55, z, 1, gir);
    flama.posar(sf, x, ALT_MUR * 0.55, z, 1, gir);
    colLocades.set(clau, { clau, x, z, girs: gir, slot: sf, slots: [sp, sb, sf], pila: 'suplent' });
  }

  /** Col·loca una torxa i els seus sprites de foc. */
  function colLocar(clau, x, z, gir) {
    colLocarModel(clau, x, z, gir);
    posarFoc(clau, x, z);
    if (!ombresTorxa.has(clau)) {
      const pilaOmbra = obtenirPila('ombra_suau', geoOmbraTorxa, matOmbraTorxa);
      const so = pilaOmbra.afegir();
      const ox = x + Math.sin(gir) * 0.36;
      const oz = z + Math.cos(gir) * 0.36;
      pilaOmbra.posar(so, ox, 0.018, oz, 1, gir);
      ombresTorxa.set(clau, so);
    }
  }

  function llevarModel(clau) {
    const col = colLocades.get(clau);
    if (!col) return;
    if (col.pila === 'art' && pilaArt) pilaArt.alliberar(col.slot);
    else if (col.pila === 'art' && col.objecte) grup.remove(col.objecte);
    else if (col.pila === 'suplent') {
      obtenirPila('pal', geoPal, matPal).alliberar(col.slots[0]);
      obtenirPila('braserol', geoBras, matBraserol).alliberar(col.slots[1]);
      obtenirPila('flama', geoFlama, matFlama).alliberar(col.slots[2]);
    }
    colLocades.delete(clau);
  }

  /** Lleva la torxa i els seus sprites. */
  function llevar(clau) {
    llevarModel(clau);
    llevarFoc(clau);
    const so = ombresTorxa.get(clau);
    if (so !== undefined) {
      piles.get('ombra_suau')?.alliberar(so);
      ombresTorxa.delete(clau);
    }
  }

  /** Recalcula les torxes que pengen d'una casella de sòl. */
  function refrescarCasella(x, z) {
    if (x < 0 || z < 0 || x >= AMPLADA || z >= ALCADA) return;
    // Primer, fora qualsevol torxa que esta casella haguera demanat.
    for (const [clau, col] of [...colLocades]) {
      if (clau.startsWith(`${x},${z},`)) llevar(clau);
      void col;
    }
    if (!mapa) return;
    if (typeof mapa.revelat === 'function' && !mapa.revelat(x, z)) return;
    const t_ = mapa.terreny(x, z);
    if (t_ === TERRENY.AIGUA || typeof mapa.esSolid !== 'function' || mapa.esSolid(x, z)) return;
    if (mapa.propietari(x, z) !== BANDOL.MONSTRES) return;
    if (!tocaTorxa(x, z)) return;

    const veïns = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let i = 0; i < veïns.length; i++) {
      const [dx, dz] = veïns[i];
      const wx = x + dx;
      const wz = z + dz;
      if (wx < 0 || wz < 0 || wx >= AMPLADA || wz >= ALCADA) continue;
      if (!mapa.esSolid(wx, wz)) continue;
      if (typeof mapa.revelat === 'function' && !mapa.revelat(wx, wz)) continue;
      // La torxa va a la cara de la paret que mira al sòl.
      const px = wx + 0.5 - dx * 0.44;
      const pz = wz + 0.5 - dz * 0.44;
      const gir = Math.atan2(-dx, -dz);
      colLocar(`${x},${z},${i}`, px, pz, gir);
    }
  }

  /** Recalcula tot el mapa (càrrega inicial, canvi d'art, JOC_INICI). */
  function refrescarTot() {
    for (const clau of [...colLocades.keys()]) llevar(clau);
    if (!mapa) return;
    for (let z = 0; z < ALCADA; z++) for (let x = 0; x < AMPLADA; x++) refrescarCasella(x, z);
  }

  /* ───────────────────────── llums ───────────────────────── */

  /**
   * V-01b · un `SpotLight` que apunta cap avall dona ombra de torxa amb **un sol
   * mapa** (2048, PCFSoft). Convé més que fer-ho amb la llum puntual, que
   * demanaria un cub de sis cares per torxa: el pressupost de draw calls de D4
   * es menjava la faena bona.
   */
  function assegurarFocosOmbres() {
    if (focosOmbra.length >= TORXES_AMB_OMBRA) return;
    const potOmbres = escenaCtl.renderer?.shadowMap?.enabled !== false;
    if (!potOmbres) return;
    while (focosOmbra.length < TORXES_AMB_OMBRA) {
      const foco = new THREE.SpotLight(0xffb060, 0, 11, Math.PI * 0.42, 0.7, 1.4);
      foco.name = `foco_torxa_ombra_${focosOmbra.length}`;
      foco.castShadow = true;
      foco.shadow.mapSize.set(512, 512);
      foco.shadow.camera.near = 0.4;
      foco.shadow.camera.far = 18;
      foco.shadow.bias = -0.0015;
      foco.shadow.normalBias = 0.03;
      foco.shadow.radius = 3;
      foco.visible = false;
      grupLlums.add(foco);
      grupLlums.add(foco.target);
      focosOmbra.push(foco);
    }
  }

  /** Reparteix les poques llums reals entre les torxes més pròximes. */
  function actualitzarLlums(dt) {
    const camera = escenaCtl.cameraRef?.three ?? null;
    const base = ctx.config?.qualitat === 'baixa' ? MAX_LLUMS_BAIXA : MAX_LLUMS_ALTA;
    const max = pressupost === null ? base : Math.max(0, Math.min(base, pressupost));

    tempsOrdre -= dt;
    // Si canvia el topall (qualitat o pressupost), es reparteixen de seguida.
    const canviMax = max !== ultimMax;
    if (canviMax) ultimMax = max;
    if (tempsOrdre <= 0 || canviMax) {
      tempsOrdre = INTERVAL_ORDRE;
      const origen = camera ? camera.position : _punt.set(24, 10, 24);
      ordenadesActuals = [...colLocades.values()]
        .map((c) => ({ c, d: (c.x - origen.x) ** 2 + (c.z - origen.z) ** 2 }))
        .sort((a, b) => a.d - b.d)
        .slice(0, max);

      while (llums.length < max) {
        const llum = new THREE.PointLight(0xffa455, 0, 8.8, 1.55);
        llum.name = `llum_torxa_${llums.length}`;
        grupLlums.add(llum);
        llums.push(llum);
      }
      assegurarFocosOmbres();
      for (let i = 0; i < llums.length; i++) {
        const triada = ordenadesActuals[i];
        const llum = llums[i];
        if (!triada) {
          llum.visible = false;
          llum.intensity = 0;
          continue;
        }
        llum.visible = true;
        llum.position.set(triada.c.x, ALT_MUR * 0.92, triada.c.z);
        llum.userData.fase = (triada.c.x * 3.1 + triada.c.z * 7.7) % 6.28;
      }
    }

    // V-01b · les dos torxes més pròximes també tenen un focus amb ombra real.
    for (let i = 0; i < focosOmbra.length; i++) {
      const foco = focosOmbra[i];
      const triada = ordenadesActuals[i];
      if (!triada || max === 0) {
        foco.visible = false;
        foco.intensity = 0;
        continue;
      }
      foco.visible = true;
      foco.position.set(triada.c.x, ALT_MUR * 0.92, triada.c.z);
      foco.target.position.set(triada.c.x + 0.35, 0, triada.c.z + 0.35);
      foco.target.updateMatrixWorld?.();
      foco.userData.fase = (triada.c.x * 3.1 + triada.c.z * 7.7) % 6.28;
    }
    for (const foco of focosOmbra) {
      if (!foco.visible) continue;
      const fase = foco.userData.fase ?? 0;
      foco.intensity = 14 + Math.sin(t * 9.3 + fase) * 2.4 + Math.sin(t * 21.7 + fase * 2) * 1.2;
    }

    // Parpelleig de flama càlida #FFB060 (cada fotograma, perquè és el que dona vida).
    for (const llum of llums) {
      if (!llum.visible) continue;
      const fase = llum.userData.fase ?? 0;
      llum.intensity = 7.6 + Math.sin(t * 9.3 + fase) * 1.1 + Math.sin(t * 21.7 + fase * 2) * 0.55;
    }
  }

  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    t += d;

    reintentArt += d;
    if (reintentArt >= RETRET_ART && !plantillaArt) {
      reintentArt = 0;
      if (!artBuscada || !plantillaArt) {
        artBuscada = false; // reintenta mentres no hi haja art
        provarArt();
      }
    }

    for (const pila of piles.values()) pila.marcar();
    pilaArt?.marcar();
    actualitzarFoc();
    actualitzarLlums(d);
  }

  /* ───────────────────────── esdeveniments ───────────────────────── */

  const desubscriure = [
    ctx.bus.on(EV.MAPA_CANVI, ({ x, z } = {}) => {
      if (typeof x !== 'number' || typeof z !== 'number') return;
      // La casella i les seues veïnes: una paret pot passar a ser sòl (o al revés).
      refrescarCasella(x, z);
      refrescarCasella(x + 1, z);
      refrescarCasella(x - 1, z);
      refrescarCasella(x, z + 1);
      refrescarCasella(x, z - 1);
    }),
    ctx.bus.on(EV.MAPA_CANVI_LOT, ({ caselles } = {}) => {
      if (!Array.isArray(caselles)) return;
      for (const c of caselles) refrescarCasella(c.x, c.z);
    }),
    ctx.bus.on(EV.JOC_INICI, () => refrescarTot()),
  ];

  /**
   * Ajusta quantes `PointLight` pot encendre el sistema de torxes (per a
   * deixar marge a les llums de la Perola i del Pou). `null` = automàtic.
   */
  function posarPressupost(quant) {
    const nou = quant === null ? null : Math.max(0, Math.round(quant));
    if (nou === pressupost) return;
    pressupost = nou;
    tempsOrdre = 0; // força un repartiment nou al següent fotograma
    // Si baixa el pressupost, les llums sobrants s'amaguen de seguida.
    for (let i = 0; i < llums.length; i++) {
      if (pressupost !== null && i >= pressupost) {
        llums[i].visible = false;
        llums[i].intensity = 0;
      }
    }
  }

  /** Estadístiques per al mode de depuració. */
  function estadistiques() {
    return {
      torxes: colLocades.size,
      pressupost: pressupost ?? (ctx.config?.qualitat === 'baixa' ? MAX_LLUMS_BAIXA : MAX_LLUMS_ALTA),
      llums: llums.filter((l) => l.visible).length,
      piles: piles.size + (pilaArt ? 1 : 0),
      foc: sprites.size,
      focSprites: sprites.size * 2,
      cridesFoc: pilaFoc ? 1 : 0,
    };
  }

  /** Allibera totes les torxes i llums. */
  function destruir() {
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
    for (const clau of [...colLocades.keys()]) llevar(clau);
    for (const pila of piles.values()) pila.destruir(false);
    piles.clear();
    pilaArt?.destruir(false);
    pilaFoc?.destruir(false);
    if (texturaPropia) texturaFoc?.dispose();
    geoFoc?.dispose();
    matFoc?.dispose();
    sprites.clear();
    for (const llum of llums) grupLlums.remove(llum);
    llums.length = 0;
    ombresTorxa.clear();
    texOmbraTorxa.dispose();
    matOmbraTorxa.dispose();
    geoOmbraTorxa.dispose();
    matPal.dispose();
    matFlama.dispose();
    matBraserol.dispose();
    geoPal.dispose();
    geoFlama.dispose();
    geoBras.dispose();
    arrel.remove(grup, grupLlums);
  }

  refrescarTot();

  return {
    grup,
    actualitzar,
    refrescarCasella,
    refrescarTot,
    posarPressupost,
    estadistiques,
    destruir,
    /**
     * D2: les crides de les torxes. `grupLlums` entra en el compte a posta: les
     * llums no dibuixen res i han de sumar 0 (si un dia sumaren, sería un bug).
     */
    get colLocades() {
      return colLocades;
    },
  };
}

export default crearTorxes;
