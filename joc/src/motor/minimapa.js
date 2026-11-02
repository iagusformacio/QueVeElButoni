/**
 * minimapa.js — El plànol del cau, en 48×48 píxels i sense gastar WebGL.
 * -----------------------------------------------------------------------
 * Un minimapa de 1999 no és una càmera xicoteta: és un **plànol**. Així que
 * ací no es torna a dibuixar el món: es pinta una quadrícula de 48×48 píxels
 * (un píxel = una casella) en un `<canvas>` 2D i s'amplia per CSS amb
 * `image-rendering: pixelated`. Cost: **zero draw calls** de WebGL i una
 * actualització barata.
 *
 * Tres capes, i cada una es toca quan toca:
 *
 *   1. **base** (`canvasBase`) — terreny, tint de sala i caselles amagades.
 *      Només es repinta la casella que canvia (`MAPA_CANVI`, `MAPA_CANVI_LOT`,
 *      `SALA_*`). Pinta el mapa sencer una vegada a l'inici i prou.
 *   2. **viu** (`canvasViu`) — criatures, el lloc on mossega la Mà, la marca de
 *      possessió i el rectangle del que veu la càmera. Es buida i es torna a
 *      pintar **10 vegades per segon**, no 60: el plànol no necessita més.
 *   3. **marc** (el DIV de fora) — vora, fons i la lletra «N» del nord, per CSS.
 *
 * El que encara no s'ha revelat es pinta **negre**, no gris: al joc de veritat
 * el cau és fosc i el plànol també ha de mentir igual que la cambra.
 *
 * Es pot amagar i mostrar amb **F2** o pel servei (`motor.minimapa(true)`).
 *
 * **R18.3 · clic per a viatjar**: si li donen `cameraCtl` (que `index.js` ja
 * li passa), el plànol accepta clic i toc i hi porta la càmera. És l'única
 * cosa que captura del ratolí: res d'arrossegar ni de roda, que per a això ja
 * està el món. Quan està amagat, `pointer-events` torna a `none` i no molesta.
 */

import { EV, TERRENY, BANDOL, COLOR_SALA, COLOR_BANDOL } from '../nucli/contracte.js';

/** Color de cada terreny al plànol (el que la guia d'estil no diu, el decidix ell). */
const COLOR_TERRENY = Object.freeze({
  [TERRENY.ROCA]: '#2e2a33',
  [TERRENY.TERRA]: '#6e4c33',
  [TERRENY.VETA]: '#a3732f',
  [TERRENY.TORRO]: '#e9dcc0',
  [TERRENY.SOL]: '#3a2e28',
  [TERRENY.MUR_FORT]: '#8d8478',
  [TERRENY.AIGUA]: '#1f4a45',
  [TERRENY.RUINA]: '#6a6257',
  [TERRENY.PORTA_HEROIS]: '#8f4a12',
});

/** Casella que encara no s'ha revelat. */
const COLOR_AMAGAT = '#0d0812';
/** Fons del plànol (el que no és ni mapa). */
const COLOR_FONS = '#07040b';

/** Mida en píxels CSS de cada casella al plànol. */
const ESCALA_PX = 4;
/** Voltes per segon de la capa viva. */
const HZ_VIU = 10;

/**
 * @param {number} hex
 * @returns {string} `#rrggbb`
 */
function aCss(hex) {
  return `#${(hex >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
}

/**
 * Mescla dos colors (0 = tot `a`, 1 = tot `b`).
 * @param {string} a `#rrggbb`
 * @param {string} b `#rrggbb`
 * @param {number} k
 * @returns {string}
 */
function mescla(a, b, k) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - k) + ((pb >> 16) & 255) * k);
  const g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k);
  const bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

/**
 * Aclareix un color cap al blanc (per a les llumetes de les criatures, que a un
 * píxel necessiten vore's damunt d'un fons fosc).
 * @param {number} hex
 * @param {number} [k]
 * @returns {string}
 */
function aclarir(hex, k = 0.45) {
  return mescla(aCss(hex), '#ffffff', k);
}

/**
 * Crea el plànol del cau.
 *
 * @param {object} ctx context del contracte
 * @param {object} [opcions]
 * @param {object} [opcions.escenaCtl] per a penjar-lo damunt del llenç
 * @param {object} [opcions.cameraCtl] per a dibuixar-hi el que es veu
 * @param {number} [opcions.escala] píxels CSS per casella (per defecte 4)
 * @returns {object} controlador del plànol
 */
export function crearMinimapa(ctx, { escenaCtl = null, cameraCtl = null, escala = ESCALA_PX } = {}) {
  const amplada = ctx?.mapa?.amplada ?? 48;
  const alcada = ctx?.mapa?.alcada ?? 48;

  /* ─────────────────────────── el marc i els llenços ─────────────────────────── */

  const marc = document.createElement('div');
  marc.id = 'minimapa_motor';
  marc.setAttribute?.('aria-hidden', 'true');
  Object.assign(marc.style, {
    position: 'absolute',
    right: '10px',
    bottom: '10px',
    zIndex: '18',
    display: 'none',
    padding: '3px',
    background: 'rgba(7, 4, 11, 0.86)',
    border: '1px solid rgba(160, 120, 220, 0.5)',
    boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.85), inset 0 0 12px rgba(90, 40, 140, 0.35)',
    lineHeight: '0',
    pointerEvents: 'none',
    userSelect: 'none',
    imageRendering: 'pixelated',
  });

  /**
   * @param {string} id
   * @returns {{llenc: object, g: object|null}}
   */
  function crearLlenç(id) {
    const llenc = document.createElement('canvas');
    llenc.id = id;
    llenc.width = amplada;
    llenc.height = alcada;
    Object.assign(llenc.style, {
      display: 'block',
      width: `${amplada * escala}px`,
      height: `${alcada * escala}px`,
      imageRendering: 'pixelated',
    });
    const g = llenc.getContext?.('2d') ?? null;
    if (g) {
      g.imageSmoothingEnabled = false;
      g.fillStyle = COLOR_FONS;
      g.fillRect(0, 0, amplada, alcada);
    }
    return { llenc, g };
  }

  const base = crearLlenç('minimapa_base');
  const viu = crearLlenç('minimapa_viu');
  Object.assign(viu.llenc.style, { position: 'absolute', left: '3px', top: '3px', background: 'transparent' });

  marc.appendChild?.(base.llenc);
  marc.appendChild?.(viu.llenc);
  const contenidor = escenaCtl?.contenidor ?? document.body;
  contenidor?.appendChild?.(marc);

  /* ───────────────────────────── estat ───────────────────────────── */

  let actiu = ctx?.config?.minimapa === true;
  /**
   * L'últim color pintat a cada casella. Servix per a no repintar el mateix:
   * crear una sala emet `MAPA_CANVI_LOT` **i** `SALA_CREADA`, i sense esta
   * memòria es pintarien les mateixes nou caselles dos vegades.
   * @type {string[]}
   */
  const cache = new Array(amplada * alcada).fill(null);
  let acumulatViu = 1; // força un primer pintat
  let pintatTot = false;
  let t = 0;

  /* ───────────────────────────── capa base ───────────────────────────── */

  /**
   * El color d'una casella segons el terreny, el propietari i la sala.
   * @param {number} x
   * @param {number} z
   * @returns {string}
   */
  function colorCasella(x, z) {
    const mapa = ctx?.mapa;
    if (!mapa) return COLOR_AMAGAT;
    if (typeof mapa.revelat === 'function' && !mapa.revelat(x, z)) return COLOR_AMAGAT;

    let terra = COLOR_TERRENY[TERRENY.ROCA];
    if (typeof mapa.terreny === 'function') {
      const t_ = mapa.terreny(x, z);
      terra = COLOR_TERRENY[t_] ?? COLOR_TERRENY[TERRENY.ROCA];
      // El sòl excavat es tenyeix segons de qui és.
      if (t_ === TERRENY.SOL && typeof mapa.propietari === 'function') {
        const prop = mapa.propietari(x, z);
        if (prop === BANDOL.MONSTRES) terra = mescla(terra, aCss(COLOR_BANDOL[BANDOL.MONSTRES]), 0.3);
        else if (prop === BANDOL.HEROIS) terra = mescla(terra, aCss(COLOR_BANDOL[BANDOL.HEROIS]), 0.42);
      }
    }
    // Una sala mana sobre el terreny: el seu color és la informació.
    const sala = ctx?.sales?.aCasella?.(x, z) ?? null;
    if (sala) {
      const color = COLOR_SALA[sala.tipus];
      if (color !== undefined) terra = mescla(terra, aCss(color), 0.72);
    }
    // Les caselles marcades per a cavar, més clares.
    if (typeof mapa.marcat === 'function' && mapa.marcat(x, z)) terra = mescla(terra, '#ffe066', 0.45);
    return terra;
  }

  /**
   * Repinta una sola casella de la capa base.
   * @param {number} x
   * @param {number} z
   */
  function pintarCasella(x, z) {
    const g = base.g;
    if (!g) return;
    if (!(x >= 0 && z >= 0 && x < amplada && z < alcada)) return;
    const i = z * amplada + x;
    const color = colorCasella(x, z);
    if (cache[i] === color) return; // ja està així: no gastem ni un fillRect
    cache[i] = color;
    g.fillStyle = color;
    g.fillRect(x, z, 1, 1);
  }

  /** Repinta el plànol sencer (una vegada, o quan canvia el món de colp). */
  function pintarTot() {
    const g = base.g;
    if (!g) return;
    g.fillStyle = COLOR_FONS;
    g.fillRect(0, 0, amplada, alcada);
    cache.fill(null);
    for (let z = 0; z < alcada; z++) {
      for (let x = 0; x < amplada; x++) pintarCasella(x, z);
    }
    pintatTot = true;
  }

  /* ───────────────────────────── capa viva ───────────────────────────── */

  /** Buidar i repintar criatures, Mà, possessió i el rectangle de la càmera. */
  function pintarViu() {
    const g = viu.g;
    if (!g) return;

    if (typeof g.clearRect === 'function') g.clearRect(0, 0, amplada, alcada);
    else {
      g.fillStyle = COLOR_FONS;
      g.fillRect(0, 0, amplada, alcada);
    }

    const mapa = ctx?.mapa;
    const revelat = (x, z) => (typeof mapa?.revelat === 'function' ? !!mapa.revelat(Math.floor(x), Math.floor(z)) : true);

    // 1. Criatures i objectes. Un píxel per cap, en el color del seu bàndol.
    const entitats = ctx?.entitats?.totes?.() ?? [];
    const enMa = Array.isArray(ctx?.estat?.jugador?.ma) ? ctx.estat.jugador.ma : [];
    const posseida = ctx?.estat?.jugador?.possessio ?? null;
    for (const e of entitats) {
      if (!e || e.visible === false) continue;
      if (e.categoria === 'trampa' || e.categoria === 'projectil') continue;
      const x = Math.floor(e.x);
      const z = Math.floor(e.z);
      if (!revelat(e.x, e.z)) continue;
      if (enMa.includes(e.id)) {
        // El que està en la Mà ya no està al món: es veu com una llumeta.
        g.fillStyle = '#ffffff';
        g.fillRect(x, z, 1, 1);
        continue;
      }
      const color = COLOR_BANDOL[e.bandol];
      g.fillStyle = color !== undefined
        ? aclarir(color, e.categoria === 'item' ? 0.15 : 0.5)
        : '#c9c2d8';
      g.fillRect(x, z, 1, 1);
    }

    // 2. Qui està posseït, ben blanc i més gran: el jugador ha de saber-ho.
    if (posseida) {
      const ent = ctx?.entitats?.get?.(posseida) ?? null;
      if (ent) {
        g.fillStyle = '#ffffff';
        g.fillRect(Math.floor(ent.x) - 1, Math.floor(ent.z), 3, 1);
        g.fillRect(Math.floor(ent.x), Math.floor(ent.z) - 1, 1, 3);
      }
    }

    // 3. El que veu la càmera: un rectangle fi. És aproximat (no gira amb la
    //    càmera) però a 48 píxels ningú no ho nota i és el que ajuda a orientar-se.
    const cam = cameraCtl?.desti ?? cameraCtl?.act ?? null;
    if (cam && Number.isFinite(cam.x) && Number.isFinite(cam.z)) {
      // La càmera mira de dalt a 57°: el que es veu és més alt que ample, però
      // en un plànol de 48×48 el que ajuda és vore on estàs, no la forma exacta.
      const dist = Number.isFinite(cam.dist) ? cam.dist : 14;
      const migAmple = Math.min(12, Math.max(2.5, dist * 0.62));
      const migAlt = Math.min(10, Math.max(2, dist * 0.42));
      g.strokeStyle = 'rgba(230, 220, 255, 0.85)';
      g.lineWidth = 1;
      g.strokeRect?.(
        Math.round(cam.x - migAmple),
        Math.round(cam.z - migAlt),
        Math.round(migAmple * 2),
        Math.round(migAlt * 2),
      );
    }
  }

  /* ───────────────────────────── bucle ───────────────────────────── */

  /**
   * @param {number} dt segons
   */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    t += d;
    if (!pintatTot) pintarTot();
    if (!actiu) return;
    acumulatViu += d;
    if (acumulatViu < 1 / HZ_VIU) return;
    acumulatViu = 0;
    pintarViu();
  }

  /* ───────────────────────────── esdeveniments ───────────────────────────── */

  const desubscriure = [
    // Canvi d'una casella o d'un grapat: es repinta només això.
    ctx?.bus?.on?.(EV.MAPA_CANVI, ({ x, z } = {}) => {
      pintarCasella(x, z);
      pintarCasella(x + 1, z);
      pintarCasella(x - 1, z);
      pintarCasella(x, z + 1);
      pintarCasella(x, z - 1);
    }) ?? (() => {}),
    ctx?.bus?.on?.(EV.MAPA_CANVI_LOT, ({ caselles } = {}) => {
      if (!Array.isArray(caselles)) return;
      for (const c of caselles) if (c) pintarCasella(c.x, c.z);
    }) ?? (() => {}),
    // Una sala pot canviar el color de moltes caselles alhora.
    ctx?.bus?.on?.(EV.SALA_CREADA, ({ id } = {}) => pintarSala(id)) ?? (() => {}),
    ctx?.bus?.on?.(EV.SALA_CANVIADA, ({ id } = {}) => pintarSala(id)) ?? (() => {}),
    ctx?.bus?.on?.(EV.SALA_ELIMINADA, ({ id, caselles } = {}) => pintarCaselles(caselles)) ?? (() => {}),
    ctx?.bus?.on?.(EV.JOC_INICI, () => pintarTot()) ?? (() => {}),
  ];

  /**
   * @param {string} id
   */
  function pintarSala(id) {
    const sala = ctx?.sales?.get?.(id) ?? null;
    if (!sala) return;
    pintarCaselles(sala.caselles);
  }

  /**
   * @param {Array<{x:number,z:number}>} caselles
   */
  function pintarCaselles(caselles) {
    if (!Array.isArray(caselles)) return;
    for (const c of caselles) if (c) pintarCasella(c.x, c.z);
  }

  /* ───────────────────────────── tecles ───────────────────────────── */

  /**
   * @param {KeyboardEvent} ev
   */
  function enTecla(ev) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName ?? '')) return;
    if (ev.code === 'F2') {
      ev.preventDefault?.();
      posarActiu(!actiu);
    }
  }
  /**
   * R18.3 · clic al plànol: la càmera hi va. Les coordenades del rectangle
   * escalat es tornen a caselles amb una regla de tres sobre `marc`.
   * @param {PointerEvent} ev
   */
  function enClicPlanol(ev) {
    if (!actiu || !cameraCtl?.anarA) return;
    const r = marc.getBoundingClientRect?.();
    if (!r || !r.width || !r.height) return;
    const x = ((ev.clientX - r.left) / r.width) * amplada;
    const z = ((ev.clientY - r.top) / r.height) * alcada;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    ev.preventDefault?.();
    ev.stopPropagation?.();
    cameraCtl.anarA(x, z, true);
  }

  if (cameraCtl?.anarA) marc.addEventListener?.('pointerdown', enClicPlanol);

  window.addEventListener?.('keydown', enTecla);

  /* ───────────────────────────── api ───────────────────────────── */

  /**
   * @param {boolean} valor
   */
  function posarActiu(valor) {
    actiu = !!valor;
    if (marc.style) marc.style.display = actiu ? 'block' : 'none';
    marc.setAttribute?.('aria-hidden', actiu ? 'false' : 'true');
    // R18.3: només captura el ratolí quan es veu.
    if (marc.style) marc.style.pointerEvents = actiu && cameraCtl?.anarA ? 'auto' : 'none';
    if (marc.style && actiu) marc.style.cursor = 'crosshair';
    if (actiu) {
      if (!pintatTot) pintarTot();
      // Que arranque amb el que veu la càmera ara, sense esperar 100 ms.
      acumulatViu = 1;
      pintarViu();
    }
  }

  const api = {
    /** @returns {boolean} */
    estaActiu: () => actiu,
    posarActiu,
    /** @returns {boolean} l'estat nou */
    alternar() {
      posarActiu(!actiu);
      return actiu;
    },
    actualitzar,
    /** Força un repintat sencer (canvi de nivell, o si alguna cosa s'ha deslluït). */
    refrescar() {
      pintarTot();
      pintarViu();
    },
    /** Només per a les proves i per a depurar: el color que tocaria a una casella. */
    colorDe: (x, z) => colorCasella(x, z),
    element: marc,
    llencos: { base: base.llenc, viu: viu.llenc },
    /** El temps acumulat (per a animacions externes, si mai cal). */
    get temps() {
      return t;
    },
    /** Ho lleva tot: nodes, escoltadors i cap rastre. */
    destruir() {
      for (const treu of desubscriure) treu?.();
      desubscriure.length = 0;
      window.removeEventListener?.('keydown', enTecla);
      marc.removeEventListener?.('pointerdown', enClicPlanol);
      base.llenc.remove?.();
      viu.llenc.remove?.();
      marc.remove?.();
    },
  };

  if (actiu) posarActiu(true);
  return api;
}

export default crearMinimapa;
