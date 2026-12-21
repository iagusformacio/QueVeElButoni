/**
 * barres.js — Barra de vida i icones d'estat damunt de cada criatura.
 * ------------------------------------------------------------------
 * Tot el que cal saber d'un monstre, d'un colp d'ull i sense text: una barra
 * de vida i una filera d'icones (son, gana, enfadat, vaga, atordit, enganxat,
 * espantat, horror, nivell, cura).
 *
 * Com s'estalvien draw calls i treball:
 *   · Només es dibuixa damunt de les criatures **ferides, amb icones, a la mà
 *     o seleccionades**; la resta van netes.
 *   · Cada barra és un `<canvas>` de 96×32 píxels que **només es repinta quan
 *     canvia** (vida quantitzada a 20 passos, conjunt d'icones o nivell).
 *   · Es limita el nombre de barres simultànies (`MAX_BARRES`, les més a prop
 *     de la càmera) per a no passar mai del pressupost de draw calls.
 *   · La barra manté una mida constant en pantalla: s'escala amb la distància.
 */

import * as THREE from 'three';
import { CATEGORIA, ICONA } from '../nucli/contracte.js';

const AMPLADA_LLENÇ = 96;
const ALT_LLENÇ = 32;
const MAX_BARRES = 48;
const ICONA_MIDA = 11;
const ICONES_MAX = 5;

/** Colors de la barra segons la vida. */
const COLOR_VIDA = [0xd9382f, 0xe8a72b, 0x4fbf5f];

/**
 * Pinta una icona d'estat (dibuixos de 11×11 píxels, estil de 1999).
 * @param {CanvasRenderingContext2D} g
 * @param {string} nom clau de `ICONA`
 * @param {number} x
 * @param {number} y
 * @param {string|number} [param] per a la icona de nivell
 */
function pintarIcona(g, nom, x, y, param) {
  const m = ICONA_MIDA / 11;
  const r = (cx, cy, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x + cx * m), Math.round(y + cy * m), Math.max(1, Math.round(w * m)), Math.max(1, Math.round(h * m)));
  };
  // Fons fosc comú perquè qualsevol icona es llija damunt del mapa.
  r(0, 0, 11, 11, 'rgba(12,8,18,0.78)');

  switch (nom) {
    case ICONA.SON: // tres «z» que pugen
      r(2, 6, 4, 1, '#cfe3ff');
      r(2, 7, 1, 1, '#cfe3ff');
      r(5, 6, 1, 1, '#cfe3ff');
      r(3, 3, 3, 1, '#9fc4ff');
      r(5, 2, 1, 1, '#9fc4ff');
      r(3, 1, 1, 1, '#9fc4ff');
      r(7, 8, 3, 1, '#7fa8e0');
      break;
    case ICONA.GANA: // cuixa de pollastre
      r(3, 2, 4, 4, '#e8a34a');
      r(2, 3, 1, 2, '#c97f2a');
      r(5, 5, 1, 1, '#c97f2a');
      r(6, 6, 4, 1, '#f2e6d0');
      r(8, 7, 2, 1, '#f2e6d0');
      break;
    case ICONA.ENFADAT: // cara roja i celles
      r(2, 2, 7, 7, '#d94b3a');
      r(3, 4, 2, 1, '#3a1010');
      r(6, 4, 2, 1, '#3a1010');
      r(3, 3, 1, 1, '#3a1010');
      r(7, 3, 1, 1, '#3a1010');
      r(3, 7, 5, 1, '#3a1010');
      break;
    case ICONA.VAGA: // cercle barrat
      r(2, 2, 7, 7, '#8d8d99');
      r(3, 3, 5, 5, '#20202a');
      r(2, 5, 7, 1, '#ff6b5e');
      break;
    case ICONA.ATORDIT: // estrelles
      r(5, 2, 1, 7, '#ffe066');
      r(2, 5, 7, 1, '#ffe066');
      r(3, 3, 1, 1, '#fff3b0');
      r(7, 7, 1, 1, '#fff3b0');
      r(2, 2, 1, 1, '#ffd24a');
      r(8, 2, 1, 1, '#ffd24a');
      break;
    case ICONA.ENGANXAT: // gota de caramel apegalosa
      r(4, 2, 3, 2, '#ffd24a');
      r(3, 4, 5, 3, '#e8a72b');
      r(4, 7, 3, 2, '#c9871a');
      r(5, 3, 1, 1, '#fff3b0');
      break;
    case ICONA.ESPANTAT: // cara blanca amb la boca oberta
      r(2, 2, 7, 7, '#e8e8f0');
      r(3, 4, 1, 1, '#20202a');
      r(7, 4, 1, 1, '#20202a');
      r(4, 6, 3, 3, '#20202a');
      break;
    case ICONA.HORROR: // calavera
      r(2, 2, 7, 6, '#f2f2f5');
      r(3, 4, 2, 2, '#20202a');
      r(6, 4, 2, 2, '#20202a');
      r(4, 8, 3, 1, '#f2f2f5');
      break;
    case ICONA.NIVELL: { // número en or
      r(2, 2, 7, 7, '#f2c14a');
      r(3, 3, 5, 5, '#2a1c0a');
      g.fillStyle = '#ffe9a8';
      g.font = `bold ${Math.round(6 * m) + 3}px monospace`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(param ?? 1).slice(0, 2), x + 5.5 * m, y + 5.7 * m);
      break;
    }
    case ICONA.RAPID: // R14.5 · espardenya corrent (l'espardenyada està activa)
      // Vista de perfil: sola clara, corda fosca i el borrissol de darrere.
      r(1, 6, 8, 2, '#d8b06a');   // sola
      r(1, 6, 8, 1, '#f0d49a');   // llum de la sola
      r(2, 8, 6, 1, '#8a6a34');   // ombra davall
      r(2, 4, 1, 2, '#c0392b');   // corda del darrere
      r(4, 3, 1, 3, '#e05a3a');   // corda del mig
      r(6, 4, 1, 2, '#c0392b');   // corda del davant
      r(3, 2, 4, 1, '#f2e6c8');   // cintes del coll
      r(8, 3, 2, 1, '#9fd7ff');   // ratlleta de «ràpid»
      r(7, 1, 1, 1, '#cbe8ff');
      break;
    case ICONA.CURA: // creu verda
      r(4, 2, 3, 7, '#4fbf5f');
      r(2, 4, 7, 3, '#4fbf5f');
      r(5, 3, 1, 5, '#a8f0a8');
      break;
    default: // icona desconeguda: quadret neutre
      r(3, 3, 5, 5, '#9aa0aa');
      break;
  }
}

/**
 * Crea el sistema de barres i icones.
 * @param {object} ctx context del contracte
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @param {() => (object|null)} [opcions.obtenirVisual] per a l'alçada del model
 * @returns {object} controlador de barres
 */
export function crearBarres(ctx, { escenaCtl, obtenirVisual = () => null }) {
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;
  const grup = new THREE.Group();
  grup.name = 'barres';
  arrel.add(grup);

  /** @type {Map<string, {sprite: THREE.Sprite, llenç: HTMLCanvasElement, g: CanvasRenderingContext2D, textura: THREE.CanvasTexture, clau: string}>} */
  const barres = new Map();
  const CATEGORIES = new Set([CATEGORIA.MONSTRE, CATEGORIA.HEROI]);
  const _punt = new THREE.Vector3();

  /**
   * Crea el sprite d'una entitat.
   * @param {string} id
   */
  function crearSprite(id) {
    const llenç = document.createElement('canvas');
    llenç.width = AMPLADA_LLENÇ;
    llenç.height = ALT_LLENÇ;
    const g = llenç.getContext('2d');
    const textura = new THREE.CanvasTexture(llenç);
    textura.magFilter = THREE.NearestFilter;
    textura.minFilter = THREE.NearestFilter;
    textura.generateMipmaps = false;
    textura.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({
      map: textura,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
      sizeAttenuation: true,
    });
    const sprite = new THREE.Sprite(material);
    sprite.name = `barra_${id}`;
    sprite.renderOrder = 40;
    sprite.visible = false;
    grup.add(sprite);
    const registre = { sprite, llenç, g, textura, clau: '' };
    barres.set(id, registre);
    return registre;
  }

  /**
   * @param {string} id
   */
  function eliminarSprite(id) {
    const b = barres.get(id);
    if (!b) return;
    grup.remove(b.sprite);
    b.sprite.material.map = null;
    b.sprite.material.dispose();
    b.textura.dispose();
    barres.delete(id);
  }

  /**
   * Repinta el canvas d'una barra (només si l'estat ha canviat).
   * @param {object} b registre
   * @param {object} ent
   * @param {boolean} seleccionada
   */
  function pintar(b, ent, seleccionada) {
    const vidaMax = Math.max(0.0001, ent.vidaMax ?? 1);
    const vida = Math.max(0, Math.min(1, (ent.vida ?? vidaMax) / vidaMax));
    const icones = (Array.isArray(ent.icones) ? ent.icones : []).slice();
    // R14.5 · si l'espardenyada del Butoni està vigent (`dades.espardenyadaFins`,
    // que marca `jugabilitat/butonis.js`), la icona ix sense que ningú haja de
    // tocar la llista `ent.icones` de la IA.
    const segons = ctx.estat?.temps?.segons ?? 0;
    const rapid = (ent.dades?.espardenyadaFins ?? 0) > segons;
    if (rapid && !icones.includes(ICONA.RAPID)) icones.push(ICONA.RAPID);
    icones.length = Math.min(icones.length, ICONES_MAX);
    const dormint = ent.anim === 'dormir';
    const curant = dormint && vida < 0.999;
    const passos = dormint ? 100 : 20;
    const numVida = dormint ? `${Math.ceil(ent.vida ?? vidaMax)}/${Math.ceil(vidaMax)}` : '';
    const clau = `${Math.round(vida * passos)}|${numVida}|${icones.join(',')}|${ent.nivell ?? 0}|${seleccionada ? 1 : 0}|${curant ? 1 : 0}`;
    if (clau === b.clau) return;
    b.clau = clau;

    const g = b.g;
    if (!g) return;
    g.clearRect(0, 0, AMPLADA_LLENÇ, ALT_LLENÇ);
    g.imageSmoothingEnabled = false;

    /* ── barra de vida ── */
    const x0 = 2;
    const y0 = 2;
    const ample = AMPLADA_LLENÇ - 4;
    const alt = dormint ? 11 : 9;
    g.fillStyle = curant ? 'rgba(99,230,150,0.95)' : (seleccionada ? 'rgba(255,224,102,0.95)' : 'rgba(12,8,18,0.82)');
    g.fillRect(x0 - 1, y0 - 1, ample + 2, alt + 2);
    g.fillStyle = 'rgba(30,22,40,0.95)';
    g.fillRect(x0, y0, ample, alt);
    const plena = Math.round(ample * vida);
    const color = curant ? 0x52df86 : COLOR_VIDA[vida > 0.6 ? 2 : vida > 0.3 ? 1 : 0];
    g.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    g.fillRect(x0, y0, plena, alt);
    // Brillantor de dalt (com una barra de joc vell).
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.fillRect(x0, y0 + 1, plena, 2);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(x0, y0 + alt - 2, plena, 2);
    // Marques cada 25 %.
    g.fillStyle = 'rgba(0,0,0,0.45)';
    for (let i = 1; i < 4; i++) g.fillRect(x0 + Math.round((ample * i) / 4), y0, 1, alt);
    if (dormint && g.fillText) {
      g.font = 'bold 8px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(10,6,14,0.9)';
      g.fillText(numVida, x0 + ample / 2 + 1, y0 + alt / 2 + 1);
      g.fillStyle = '#f8fff9';
      g.fillText(numVida, x0 + ample / 2, y0 + alt / 2);
    }

    /* ── icones ── */
    if (icones.length) {
      const ampleTotal = icones.length * (ICONA_MIDA + 2);
      let x = Math.round((AMPLADA_LLENÇ - ampleTotal) / 2);
      const y = 14;
      for (const icona of icones) {
        pintarIcona(g, icona, x, y, icona === ICONA.NIVELL ? ent.nivell ?? 1 : undefined);
        x += ICONA_MIDA + 2;
      }
    }

    b.textura.needsUpdate = true;
  }

  /**
   * Cada fotograma: decideix quines barres es veuen i les col·loca.
   * @param {number} dt
   */
  function actualitzar(dt) {
    void dt;
    const camera = escenaCtl.cameraRef?.three ?? null;
    const llista = ctx.entitats?.totes?.() ?? [];
    const mapa = ctx.mapa;
    const enMa = Array.isArray(ctx.estat?.jugador?.ma) ? ctx.estat.jugador.ma : [];

    /** @type {{ent: object, dist: number}[]} */
    const candidates = [];
    for (const ent of llista) {
      if (!ent || !ent.id) continue;
      if (!CATEGORIES.has(ent.categoria)) continue;
      if (ent.visible === false) continue;
      if (mapa && typeof mapa.revelat === 'function' && !ent.enMa && !mapa.revelat(Math.floor(ent.x), Math.floor(ent.z))) continue;
      const ferida = (ent.vida ?? 1) < (ent.vidaMax ?? 1) - 0.0001;
      const dormint = ent.anim === 'dormir';
      const teIcones = (Array.isArray(ent.icones) && ent.icones.length > 0)
        || (ent.dades?.espardenyadaFins ?? 0) > (ctx.estat?.temps?.segons ?? 0);
      const aLaMa = enMa.includes(ent.id);
      const seleccionada = ent.dades?.seleccionada === true;
      if (!ferida && !dormint && !teIcones && !aLaMa && !seleccionada) continue;
      const dist = camera ? camera.position.distanceTo(_punt.set(ent.x, ent.y ?? 0, ent.z)) : 10;
      candidates.push({ ent, dist });
    }

    // Les més a prop de la càmera tenen preferència si n'hi ha massa.
    candidates.sort((a, b) => a.dist - b.dist);
    const visibles = candidates.slice(0, MAX_BARRES);
    const vistos = new Set();

    const fov = camera?.fov ?? 48;
    const altPantalla = 2 * Math.tan((fov * Math.PI) / 360);

    for (const { ent, dist } of visibles) {
      vistos.add(ent.id);
      const b = barres.get(ent.id) ?? crearSprite(ent.id);
      const seleccionada = enMa.includes(ent.id) || ent.dades?.seleccionada === true;
      pintar(b, ent, seleccionada);

      const vis = obtenirVisual(ent.id);
      const alcada = (vis?.alcada ?? 0.9) * (ent.escala ?? 1);
      const d = Math.max(1, dist);
      b.sprite.position.set(ent.x, (ent.y ?? 0) + alcada + 0.22 * d * 0.09, ent.z);
      // Mida constant en pantalla: el món creix amb la distància.
      const altMon = 0.032 * altPantalla * d;
      b.sprite.scale.set(altMon * 3, altMon, 1);
      b.sprite.visible = true;
    }

    // Les que ja no toquen, fora (i s'alliberen).
    for (const id of [...barres.keys()]) if (!vistos.has(id)) eliminarSprite(id);
  }

  /** @returns {number} barres actives */
  function comptar() {
    return barres.size;
  }

  /** Allibera totes les barres. */
  function destruir() {
    for (const id of [...barres.keys()]) eliminarSprite(id);
    arrel.remove(grup);
  }

  return { actualitzar, comptar, destruir, grup, estadistiques: () => ({ barres: barres.size }) };
}

export default crearBarres;
