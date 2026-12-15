/**
 * mapa3d.js — El mapa de 48×48 caselles, pintat amb instàncies i actualitzat
 * a trossos (cost constant per casella via `PilaInstancies`, pressupost 4 ms).
 */

import * as THREE from 'three';
import { EV, TERRENY, ALT_MUR, BANDOL, COLOR_SALA } from '../nucli/contracte.js';
import { texturaTerreny, actualitzarTextures, alliberarTextures, COLOR_TERRENY } from './textures_basiques.js';
import { PilaInstancies } from './instancies.js';

/** Nom de textura de cada terreny sòlid. */
const NOM_SOLID = Object.freeze({
  [TERRENY.ROCA]: 'roca',
  [TERRENY.TERRA]: 'terra',
  [TERRENY.VETA]: 'veta',
  [TERRENY.TORRO]: 'torro',
  [TERRENY.MUR_FORT]: 'mur_fort',
});

/** Tints i ajustos. */
const COLOR_MARCAT = 0xffd24a;
const COLOR_RUINA = 0xb9ad98;
const MAX_CASELLES_PER_FOTOGRAMA = 800;
const PRESSUPOST_MS = 4;

const _color = new THREE.Color();

/* ───────────── R11.2-2b · PEDRA AMB VOLUM (IAGUS) ─────────────
 * La roca del cau no és un pla morat: cada bloc té cantells arrodonits, un
 * mapa de normals pintat amb codi i un to de pedra que la llum de les torxes
 * pot tocar. Tot és UNA geometria i UN material per clau, compartits per les
 * instàncies: el cost en draw calls no es mou.
 */

const acota = (v, a, b) => (v < a ? a : (v > b ? b : v));

/**
 * Interruptor de les arestes arrodonides (R11.2-2b). Amb `true` cada bloc de
 * roca són ~48 triangles en compte de 12 (mesurat: 157k → 291k en la càmera
 * inicial); els draw calls NO canvien. Si algun dia cal tornar arrere en una
 * màquina molt fluixa, posar-ho a `false` i tot el mòdul continua funcionant.
 */
export const ARESTES_RODES = true;

/**
 * Caixa amb les arestes arrodonides (pedra tallada a mà).
 * @param {number} ample
 * @param {number} alt
 * @param {number} fons
 * @param {number} [radi] radi del cantell
 * @param {number} [seg] subdivisions per cara
 * @returns {THREE.BufferGeometry}
 */
export function caixaPedra(ample, alt, fons, radi = 0.11, seg = 2) {
  const g = new THREE.BoxGeometry(ample, alt, fons, seg, seg, seg);
  const pos = g.attributes.position;
  const hw = ample / 2;
  const hh = alt / 2;
  const hd = fons / 2;
  const r = Math.min(radi, hw * 0.45, hh * 0.45, hd * 0.45);
  const v = new THREE.Vector3();
  const q = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    q.set(acota(v.x, -hw + r, hw - r), acota(v.y, -hh + r, hh - r), acota(v.z, -hd + r, hd - r));
    n.copy(v).sub(q);
    const l = n.length();
    if (l > 1e-6) v.copy(q).addScaledVector(n.multiplyScalar(1 / l), r);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Mapa de normals de pedra (relleu fi) pintat amb codi, 64×64, periòdic. */
const cacheNormals = new Map();
export function normalsPedra(nom, forca = 2.2) {
  if (cacheNormals.has(nom)) return cacheNormals.get(nom);
  const M = 64;
  let s = 0;
  for (let i = 0; i < nom.length; i++) s = (s * 131 + nom.charCodeAt(i)) >>> 0;
  const atzar = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const h = new Float32Array(M * M);
  const octava = (freq, pes) => {
    const graella = new Float32Array(freq * freq);
    for (let i = 0; i < graella.length; i++) graella[i] = atzar();
    for (let y = 0; y < M; y++) {
      for (let x = 0; x < M; x++) {
        const gx = (x / M) * freq;
        const gy = (y / M) * freq;
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const fx = gx - x0;
        const fy = gy - y0;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const a = graella[(y0 % freq) * freq + (x0 % freq)];
        const b = graella[(y0 % freq) * freq + ((x0 + 1) % freq)];
        const c = graella[((y0 + 1) % freq) * freq + (x0 % freq)];
        const d = graella[((y0 + 1) % freq) * freq + ((x0 + 1) % freq)];
        h[y * M + x] += pes * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
      }
    }
  };
  octava(4, 1);
  octava(8, 0.55);
  octava(16, 0.3);
  const dades = new Uint8Array(M * M * 4);
  for (let y = 0; y < M; y++) {
    for (let x = 0; x < M; x++) {
      const hl = h[y * M + ((x + M - 1) % M)];
      const hr = h[y * M + ((x + 1) % M)];
      const hu = h[((y + M - 1) % M) * M + x];
      const hd = h[((y + 1) % M) * M + x];
      let nx = (hl - hr) * forca;
      let ny = (hu - hd) * forca;
      let nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * M + x) * 4;
      dades[i] = Math.round((nx * 0.5 + 0.5) * 255);
      dades[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dades[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dades[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(dades, M, M, THREE.RGBAFormat);
  tex.name = `normals_${nom}`;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  cacheNormals.set(nom, tex);
  return tex;
}

const _color2 = new THREE.Color();

/**
 * Crea la capa 3D del mapa.
 */
export function crearMapa3d(ctx, escenaCtl) {
  // Si el nucli encara no ha posat el mapa, es treballa amb un objecte buit:
  // les caselles ixen en roca i el motor no peta (es repinta quan arribe).
  const mapa = ctx.mapa ?? {};
  const AMPLADA = mapa?.amplada ?? 48;
  const ALCADA = mapa?.alcada ?? 48;
  const N = AMPLADA * ALCADA;
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;

  // D2: cada grup arrel del mapa porta el seu mòdul a `userData.modul`, que és
  // el que llig F3 per a dir qui gasta els draw calls. El nom de sempre es
  // conserva i no es depén de cap altre fitxer.
  const grupTerreny = new THREE.Group();
  grupTerreny.name = 'terreny';
  grupTerreny.userData.modul = 'mapa';
  const grupMarques = new THREE.Group();
  grupMarques.name = 'marques';
  grupMarques.userData.modul = 'mapa';
  arrel.add(grupTerreny, grupMarques);

  /* ───────────────────── geometries compartides ───────────────────── */

  // R11.2-2b · la roca té cantells: una sola geometria compartida (0 crides de més).
  const geoCaixa = ARESTES_RODES
    ? caixaPedra(1, ALT_MUR, 1, 0.1, 2)
    : new THREE.BoxGeometry(1, ALT_MUR, 1);
  const geoPla = new THREE.PlaneGeometry(1, 1);
  geoPla.rotateX(-Math.PI / 2);
  const geoCilindre = new THREE.CylinderGeometry(0.24, 0.31, ALT_MUR, 8, 1, false);
  const geoPic = new THREE.ConeGeometry(0.16, 0.34, 4, 1);
  geoPic.rotateX(Math.PI);

  /** @type {Map<string, THREE.Material>} */
  const materials = new Map();
  const maxAniso = escenaCtl?.renderer?.capabilities?.getMaxAnisotropy?.() ?? 16;

  // Una sola superfície òptica per a totes les instàncies. El Pou conserva el seu vòrtex.
  const tempsAigua = { value: 0 };
  function crearAigua() {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0.04 });
    mat.name = 'mat_aigua_canal';
    mat.onBeforeCompile = (programa) => {
      programa.uniforms.tempsAigua = tempsAigua;
      programa.vertexShader = 'varying vec2 puntCanal;\n' + programa.vertexShader.replace(
        '#include <project_vertex>', `
          vec4 punt = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            punt = instanceMatrix * punt;
          #endif
          puntCanal = (modelMatrix * punt).xz;
          #include <project_vertex>`);
      programa.fragmentShader = 'varying vec2 puntCanal; uniform float tempsAigua;\n' + programa.fragmentShader
        .replace('#include <map_fragment>', `
          vec2 p = puntCanal;
          float t = tempsAigua;
          float corrent = sin(dot(p, vec2(2.4, 1.3)) - t * 0.83);
          float deriva = sin(p.y * 3.2 + p.x * 4.8 + corrent - t * 0.67);
          float ona = sin(p.y * 11.6 + corrent * 1.8 + p.x * 2.2 - t * 1.7);
          float arrissada = sin(p.x * 8.1 - p.y * 6.8 + deriva * 2.0 + t * 1.13);
          float fil = sin(p.y * 29.0 + p.x * 5.3 + arrissada * 1.5 + ona - t * 2.5);
          float reflex = smoothstep(0.56, 1.0, fil) * smoothstep(0.3, 1.8, ona + deriva);
          vec3 fons = mix(vec3(0.009, 0.048, 0.092), vec3(0.023, 0.27, 0.24),
            0.49 + 0.23 * corrent + 0.12 * ona + 0.09 * arrissada + 0.065 * fil);
          diffuseColor.rgb *= fons + vec3(0.15, 0.32, 0.31) * reflex;
          totalEmissiveRadiance += fons * 0.19 + vec3(0.04, 0.11, 0.12) * reflex;`)
        .replace('#include <normal_fragment_maps>', `
          normal = normalize(normal + mat3(viewMatrix) * vec3(0.095 * arrissada, 0.0, 0.13 * ona));`);
    };
    return mat;
  }

  /**
   * Material amb filtratge trilineal, mipmaps i anisotropia màxima (V-02b).
   */
  function material(nom) {
    const cache = materials.get(nom);
    if (cache) return cache;
    if (nom === 'aigua') {
      const canal = crearAigua();
      materials.set(nom, canal);
      return canal;
    }
    const tex = texturaTerreny(nom, ctx);
    let mat;
    if (tex) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 1);
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = maxAniso;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      const esVeta = nom === 'veta' || nom === 'torro';
      mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: esVeta ? 0.52 : 0.86,
        metalness: esVeta ? 0.16 : 0.03,
      });
      // R11.2-2b · relleu fi de pedra: la llum de les torxes el fa parlar.
      if (!nom.startsWith('sol') && !['roca', 'terra', 'terra_dalt'].includes(nom)) {
        mat.normalMap = normalsPedra(nom, nom === 'mur_fort' ? 2.8 : 2.2);
        mat.normalScale.set(1.35, 1.35);
      }
    } else {
      mat = new THREE.MeshStandardMaterial({
        color: COLOR_TERRENY[nom] ?? 0x555555,
        roughness: 0.8,
        metalness: 0.04,
      });
    }
    mat.name = `mat_${nom}`;
    materials.set(nom, mat);
    return mat;
  }

  /* ───────────────────── piles d'instàncies ───────────────────── */

  /** @type {{caixes: Map<string, PilaInstancies>, sostres: Map<string, PilaInstancies>, sols: Map<string, PilaInstancies>}} */
  const piles = { caixes: new Map(), sostres: new Map(), sols: new Map() };
  /** @type {PilaInstancies|null} */
  let pilaMarques = null;
  /** @type {PilaInstancies|null} */
  let pilaRuines = null;

  /**
   * Pila per a una clau (la crea si cal).
   */
  function pilaDe(familia, clau) {
    const map = piles[familia];
    const vella = map.get(clau);
    if (vella) return vella;
    const geometria = (familia === 'sols' || familia === 'sostres') ? geoPla : geoCaixa;
    const pila = new PilaInstancies({
      geometria,
      material: material(clau),
      capacitat: familia === 'sostres' ? 96 : 128,
      pare: grupTerreny,
      nom: `${familia}_${clau}`,
    });
    if (pila.malla) {
      pila.malla.receiveShadow = familia === 'sols' || familia === 'caixes';
      pila.malla.castShadow = familia === 'caixes';
    }
    map.set(clau, pila);
    return pila;
  }

  /** Crea la pila dels pics daurats de les caselles marcades. */
  function crearPilaMarques() {
    const mat = new THREE.MeshBasicMaterial({
      color: COLOR_MARCAT,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    mat.name = 'mat_marca';
    materials.set('marca', mat);
    return new PilaInstancies({
      geometria: geoPic,
      material: mat,
      capacitat: 64,
      pare: grupMarques,
      colors: false,
      nom: 'marques',
    });
  }

  /* ───────────────────── estat per casella ───────────────────── */

  /** @type {Array<null|{caixa?: [string, number], dalt?: [string, number], sol?: [string, number], ruina?: number, objecte?: THREE.Object3D, marca?: number}>} */
  const cellules = new Array(N).fill(null);
  /** Índexs de les caselles que tenen una ruïna dibuixada amb cilindre (per si després apareix l'ART). */
  const ruinesAmbCilindre = new Set();

  const indexDe = (x, z) => z * AMPLADA + x;
  const dins = (x, z) => x >= 0 && z >= 0 && x < AMPLADA && z < ALCADA;

  /* ───────────────────── colors ───────────────────── */

  function relleuCasella(x, z) {
    const h = ((x * 73856093) ^ (z * 19349663)) >>> 0;
    return 0.88 + ((h % 19) / 18) * 0.24;
  }

  /**
   * Color (tint) d'un bloc sòlid: la casella marcada brilla i les ferides
   * s'enfosquixen a poc a poc mentre es cava. La roca no excavada/no revelada
   * mostra relleu 3D entre cara superior i penya-segat lateral (V-02c / R8.5).
   */
  function colorSolid(t, x, z, vist, esCaraDalt = false) {
    // R11.2.2 · cara de dalt 70 % més clara; relleu ±22 % (IAGUS).
    const variacio = relleuCasella(x, z);
    if (!vist) {
      // Roca per descobrir: pedra fosca (no un pla morat) però amb gra, que la
      // cara de dalt i el flanc no siguen el mateix to.
      _color.setHex(esCaraDalt ? 0xa699ab : 0x83748b).multiplyScalar(0.91 + (variacio - 1) * 0.68);
      return _color;
    }
    if (t === TERRENY.VETA || t === TERRENY.TORRO) {
      _color.setHex(esCaraDalt ? 0xf6eefb : 0xe9dcf3).multiplyScalar(variacio);
    } else if (t === TERRENY.MUR_FORT) {
      // Mur fort: pedra picada, més grisa i més dura que la roca del cau.
      _color.setHex(esCaraDalt ? 0xd3c7b9 : 0xa59a90).multiplyScalar(variacio);
    } else {
      // R11.2-2b · pedra càlida: la cara de dalt més clara (rep la llum), els
      // flancs més foscos (fan volum) i un pèl de violeta per a la paleta.
      _color.setHex(esCaraDalt ? 0xead8ca : 0xb9a7a5).multiplyScalar(variacio);
    }
    if (typeof mapa.marcat === 'function' && mapa.marcat(x, z)) _color.lerp(_color2.setHex(COLOR_MARCAT), 0.45);
    const salut = typeof mapa.salut === 'function' ? mapa.salut(x, z) : 1;
    if (typeof salut === 'number' && salut >= 0 && salut < 1) _color.multiplyScalar(0.4 + 0.6 * salut);
    return _color;
  }

  /** Sales que tenen rajola pintada pròpia en C12 (`sol_<sala>`). */
  const SALES_AMB_SOL_PINTAT = new Set([
    'cau', 'forn', 'sac', 'trinquet', 'rondalles', 'raco', 'taller', 'bar', 'perola',
  ]);

  /**
   * Quina pell de sòl toca segons el terreny, la sala, el propietari i si està revelat.
   */
  function clauSol(t, x, z, vist) {
    if (!vist) return 'sol';
    if (t === TERRENY.AIGUA) return 'aigua';
    if (t === TERRENY.PORTA_HEROIS) return 'porta_herois';
    const sala = ctx.sales?.aCasella?.(x, z) ?? null;
    if (sala && SALES_AMB_SOL_PINTAT.has(sala.tipus)) return `sol_${sala.tipus}`;
    const prop = typeof mapa.propietari === 'function' ? mapa.propietari(x, z) : BANDOL.NEUTRAL;
    if (prop === BANDOL.MONSTRES) return 'sol_monstres';
    if (prop === BANDOL.HEROIS) return 'sol_herois';
    return 'sol';
  }

  /**
   * Tint del sòl: el de la sala acompanya suaument la rajola pintada i els
   * passadissos excavats queden en penombra visible (V-02).
   */
  function colorSol(clau, x, z, vist = true) {
    const variacio = relleuCasella(x, z);
    if (!vist) {
      _color.setHex(0x2c213a).multiplyScalar(variacio);
      return _color;
    }
    if (clau === 'sol') {
      // Passadís excavat: en penombra però clarament visible.
      _color.setHex(0xc5b9c9).multiplyScalar(0.8 + 0.2 * variacio);
      return _color;
    }
    _color.setHex(0xf2edf8);
    if (!clau.startsWith('sol_')) return _color;
    const sala = ctx.sales?.aCasella?.(x, z) ?? null;
    const hex = sala ? COLOR_SALA[sala.tipus] : undefined;
    if (typeof hex === 'number') {
      const pes = SALES_AMB_SOL_PINTAT.has(sala?.tipus) ? 0.10 : 0.35;
      _color.lerp(_color2.setHex(hex), pes);
    }
    return _color;
  }

  /* ───────────────────── col·locació d'una casella ───────────────────── */

  /**
   * Deixa anar els índexs d'instància d'una casella.
   */
  function alliberarCella(i) {
    const cel = cellules[i];
    if (!cel) return;
    if (cel.caixa) piles.caixes.get(cel.caixa[0])?.alliberar(cel.caixa[1]);
    if (cel.dalt) piles.sostres.get(cel.dalt[0])?.alliberar(cel.dalt[1]);
    if (cel.sol) piles.sols.get(cel.sol[0])?.alliberar(cel.sol[1]);
    if (cel.ruina != null) {
      pilaRuines?.alliberar(cel.ruina);
      ruinesAmbCilindre.delete(i);
    }
    if (cel.objecte) grupTerreny.remove(cel.objecte);
    if (cel.marca != null) pilaMarques?.alliberar(cel.marca);
    cellules[i] = null;
  }

  /** Plantilla de la columna romana de l'ART (es busca una sola vegada). */
  let plantillaRuina = null;
  let ruinaBuscada = false;

  /**
   * Demana a l'ART el moble `columna_romana`. Si encara no hi és, es queda
   * pendent de reintent (l'ART s'inicialitza després del motor).
   */
  function obtenirPlantillaRuina() {
    if (ruinaBuscada) return plantillaRuina;
    const art = ctx.serveis?.obtenir?.('art') ?? null;
    if (!art || typeof art.crearMoble !== 'function') return null;
    try {
      plantillaRuina = art.crearMoble('columna_romana') ?? null;
    } catch (err) {
      plantillaRuina = null;
    }
    ruinaBuscada = true;
    return plantillaRuina;
  }

  function posarPaviment(t, x, z, cel, vist) {
    const clau = clauSol(t, x, z, vist);
    const pila = pilaDe('sols', clau);
    const slot = pila.afegir();
    pila.posar(slot, x + 0.5, 0, z + 0.5);
    pila.color(slot, colorSol(clau, x, z, vist));
    cel.sol = [clau, slot];
  }

  /**
   * Una ruïna: columna de l'ART si n'hi ha; si no, un cilindre instanciat.
   */
  function colLocarRuina(x, z, cel, vist) {
    const plantilla = obtenirPlantillaRuina();
    if (plantilla) {
      const obj = plantilla.clone(true);
      obj.position.set(x + 0.5, 0, z + 0.5);
      obj.rotation.y = (((x * 7 + z * 13) % 8) * Math.PI) / 4; // gir determinista
      obj.visible = vist;
      grupTerreny.add(obj);
      cel.objecte = obj;
      return;
    }
    if (!pilaRuines) {
      pilaRuines = new PilaInstancies({
        geometria: geoCilindre,
        material: material('roca'),
        capacitat: 24,
        pare: grupTerreny,
        nom: 'ruines',
      });
    }
    const slot = pilaRuines.afegir();
    pilaRuines.posar(slot, x + 0.5, ALT_MUR / 2, z + 0.5);
    pilaRuines.color(slot, vist ? COLOR_RUINA : 0x15101a);
    cel.ruina = slot;
    ruinesAmbCilindre.add(indexDe(x, z));
  }

  /**
   * Col·loca (o recol·loca) una casella sencera.
   */
  function colLocarCasella(x, z) {
    if (!dins(x, z)) return;
    const i = indexDe(x, z);
    alliberarCella(i);
    // Si el nucli encara no ha posat `ctx.mapa` (o l'ha llevat en canviar de
    // nivell), el motor no ha de petar: es pinta el sòl per defecte i avant.
    const vist = mapa && typeof mapa.revelat === 'function' ? !!mapa.revelat(x, z) : true;
    const t = mapa && typeof mapa.terreny === 'function' ? mapa.terreny(x, z) : TERRENY.SOL;
    const solid = mapa && typeof mapa.esSolid === 'function' ? !!mapa.esSolid(x, z) : false;
    /** @type {object} */
    const cel = {};

    if (solid) {
      if (t === TERRENY.RUINA) {
        // La columna és més estreta que la casella. El paviment tapa el buit.
        posarPaviment(t, x, z, cel, vist);
        colLocarRuina(x, z, cel, vist);
      } else {
        const clau = vist
          ? (NOM_SOLID[t] ?? 'roca')
          : (t === TERRENY.ROCA ? 'roca' : 'terra');
        const pila = pilaDe('caixes', clau);
        const slot = pila.afegir();
        pila.posar(slot, x + 0.5, ALT_MUR / 2, z + 0.5);
        pila.color(slot, colorSolid(t, x, z, vist, false));
        cel.caixa = [clau, slot];
        // V-02: la roca, la veta i el torró ja porten la seua textura pròpia a les 6 cares;
        // la terra posa `terra_dalt` a la cara superior (tant revelada com no excavada).
        if (t === TERRENY.TERRA || (!vist && t !== TERRENY.ROCA)) {
          const pilaDalt = pilaDe('sostres', 'terra_dalt');
          const sd = pilaDalt.afegir();
          pilaDalt.posar(sd, x + 0.5, ALT_MUR + 0.004, z + 0.5);
          pilaDalt.color(sd, colorSolid(t, x, z, vist, true));
          cel.dalt = ['terra_dalt', sd];
        } else {
          // R11.2.2 · la roca també té cara de dalt pròpia.
          const pilaDalt = pilaDe('sostres', 'roca');
          const sd = pilaDalt.afegir();
          pilaDalt.posar(sd, x + 0.5, ALT_MUR + 0.004, z + 0.5);
          pilaDalt.color(sd, colorSolid(t, x, z, vist, true));
          cel.dalt = ['roca', sd];
        }
      }
    } else {
      posarPaviment(t, x, z, cel, vist);
    }

    if (vist && mapa && typeof mapa.marcat === 'function' && mapa.marcat(x, z)) {
      if (!pilaMarques) pilaMarques = crearPilaMarques();
      const slot = pilaMarques.afegir();
      pilaMarques.posar(slot, x + 0.5, solid ? ALT_MUR + 0.5 : 0.42, z + 0.5);
      cel.marca = slot;
    }

    cellules[i] = cel;
  }

  /* ───────────────────── cua de caselles brutes ───────────────────── */

  /** @type {number[]} */
  const cua = [];
  const enCua = new Uint8Array(N);

  /**
   * Encua una casella (i, si cal, les seues veïnes).
   */
  function refrescarCasella(x, z, veins = true) {
    if (!dins(x, z)) return;
    encua(x, z);
    if (veins) {
      encua(x + 1, z);
      encua(x - 1, z);
      encua(x, z + 1);
      encua(x, z - 1);
    }
  }

  function encua(x, z) {
    if (!dins(x, z)) return;
    const i = indexDe(x, z);
    if (enCua[i]) return;
    enCua[i] = 1;
    cua.push(i);
  }

  /** Encua el mapa sencer (càrrega inicial o canvi de qualitat). */
  function refrescarTot() {
    for (let z = 0; z < ALCADA; z++) for (let x = 0; x < AMPLADA; x++) encua(x, z);
  }

  /** Refresca les caselles d'una sala (tint del sòl). */
  function refrescarSala(id) {
    const sala = ctx.sales?.get?.(id) ?? null;
    if (!sala || !Array.isArray(sala.caselles)) return;
    for (const c of sala.caselles) refrescarCasella(c.x, c.z, false);
  }

  /** Buidar la cua respectant el pressupost de temps. */
  function processarCua() {
    if (!cua.length) return;
    const ara = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const inici = ara();
    let fets = 0;
    while (cua.length && fets < MAX_CASELLES_PER_FOTOGRAMA) {
      const i = cua.pop();
      enCua[i] = 0;
      colLocarCasella(i % AMPLADA, (i / AMPLADA) | 0);
      fets++;
      if ((fets & 31) === 0 && ara() - inici > PRESSUPOST_MS) break;
    }
    marcarPiles();
  }

  /** Envia a la GPU les piles que han canviat. */
  function marcarPiles() {
    for (const familia of [piles.caixes, piles.sostres, piles.sols]) {
      for (const pila of familia.values()) pila.marcar();
    }
    pilaMarques?.marcar();
    pilaRuines?.marcar();
  }

  /* ───────────────────── bucle ───────────────────── */

  let temps = 0;
  let reintentArt = 0;
  let materialsAmbArt = false;

  /**
   * Si l'ART arriba després del motor, les textures dels materials es canvien
   * per les seues (una sola vegada). Si no n'hi ha, no passa res.
   */
  function provarMaterialsArt() {
    if (materialsAmbArt) return;
    const art = ctx.serveis?.obtenir?.('art') ?? null;
    if (!art || typeof art.texturaTerreny !== 'function') return;
    materialsAmbArt = true;
    for (const [nom, mat] of materials) {
      if (nom === 'marca' || nom === 'aigua' || mat?.userData?.r23Rajola || !mat?.isMaterial) continue;
      const nova = texturaTerreny(nom, ctx);
      if (nova && nova !== mat.map) {
        mat.map = nova;
        mat.needsUpdate = true;
      }
    }
  }

  function actualitzar(dt) {
    const d = Number.isFinite(dt) ? dt : 0;
    temps += d;
    tempsAigua.value = temps;
    actualitzarTextures(d);
    provarMaterialsArt();
    processarCua();

    // Els pics de les caselles marcades suren un poc.
    grupMarques.position.y = 0.05 * Math.sin(temps * 2.1);

    // Si l'ART arriba més tard, les ruïnes que són cilindres es refan.
    if (!ruinaBuscada && ruinesAmbCilindre.size) {
      reintentArt += d;
      if (reintentArt > 1) {
        reintentArt = 0;
        if (obtenirPlantillaRuina()) {
          for (const i of ruinesAmbCilindre) encua(i % AMPLADA, (i / AMPLADA) | 0);
          ruinesAmbCilindre.clear();
        }
      }
    }
  }

  /* ───────────────────── esdeveniments ───────────────────── */

  const desubscriure = [
    ctx.bus.on(EV.MAPA_CANVI, ({ x, z } = {}) => {
      if (typeof x === 'number' && typeof z === 'number') refrescarCasella(x, z, true);
    }),
    ctx.bus.on(EV.MAPA_CANVI_LOT, ({ caselles } = {}) => {
      if (Array.isArray(caselles)) for (const c of caselles) refrescarCasella(c.x, c.z, false);
    }),
    ctx.bus.on(EV.SALA_CREADA, ({ id } = {}) => refrescarSala(id)),
    ctx.bus.on(EV.SALA_CANVIADA, ({ id } = {}) => refrescarSala(id)),
    ctx.bus.on(EV.SALA_ELIMINADA, ({ id, caselles } = {}) => {
      if (Array.isArray(caselles)) {
        for (const c of caselles) refrescarCasella(c.x, c.z, false);
      } else {
        refrescarSala(id);
      }
    }),
    ctx.bus.on(EV.JOC_INICI, () => refrescarTot()),
  ];

  /* ───────────────────── estadístiques i neteja ───────────────────── */

  /**
   * Xifres per al mode de depuració.
   */
  function estadistiques() {
    let malles = 0;
    let instancies = 0;
    for (const familia of [piles.caixes, piles.sostres, piles.sols]) {
      for (const pila of familia.values()) {
        malles++;
        instancies += pila.comptar();
      }
    }
    if (pilaMarques) {
      malles++;
      instancies += pilaMarques.comptar();
    }
    if (pilaRuines) {
      malles++;
      instancies += pilaRuines.comptar();
    }
    return {
      malles, instancies, caselles: N, pendents: cua.length,
    };
  }

  /** Allibera tot el que ha creat el mapa. */
  function destruir() {
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
    for (let i = 0; i < N; i++) alliberarCella(i);
    cua.length = 0;
    enCua.fill(0);
    for (const familia of [piles.caixes, piles.sostres, piles.sols]) {
      for (const pila of familia.values()) pila.destruir(false);
      familia.clear();
    }
    pilaMarques?.destruir(false);
    pilaRuines?.destruir(false);
    for (const mat of materials.values()) {
      mat.map = null;
      mat.dispose();
    }
    materials.clear();
    geoCaixa.dispose();
    geoPla.dispose();
    geoCilindre.dispose();
    geoPic.dispose();
    arrel.remove(grupTerreny, grupMarques);
    alliberarTextures();
  }

  // Primera càrrega: tot el mapa a la cua (es pinta en un o dos fotogrames).
  refrescarTot();

  return {
    grupTerreny,
    grupMarques,
    amplada: AMPLADA,
    alcada: ALCADA,
    actualitzar,
    refrescarCasella,
    refrescarTot,
    refrescarSala,
    estadistiques,
    colLocarCasella,
    destruir,
  };
}

export default crearMapa3d;
