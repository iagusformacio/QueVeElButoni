/**
 * escena.js — El món de Three.js, el render i la llum de 1999.
 * ------------------------------------------------------------
 * Look buscat: un joc de PC de 1999 amb una tarja 3D nova. Dos ginys ho fan:
 *
 *   1. **Escala interna**: en qualitat alta es renderitza a resolució completa
 *      (nítid). El «píxel gros» de 1999 ja **no és per defecte** (R7.2/V-01):
 *      queda com a **qualitat `retro`** (escala 0,6 + `image-rendering:
 *      pixelated`), que el jugador encén a Opcions si vol.
 *   2. **Llum fosca i morada**: ambient molt baix tirant a morat (`#1a1024`),
 *      una llum freda suau des de dalt i `FogExp2` morada que amaga la vora
 *      del mapa.
 *
 * Sense ombres en temps real (el contracte les prohibix) i sense antialias.
 */

import * as THREE from 'three';

/**
 * Escala interna segons qualitat.
 * `retro` és l'antic «alta» de 0,6 amb píxel gros: ara és una opció, no el
 * defecte (R7.2). `alta` i `nitida` dibuixen un píxel de pantalla per píxel.
 */
export const ESCALES = Object.freeze({ retro: 0.6, alta: 1, mitjana: 0.75, baixa: 0.55, nitida: 1 });

/** Dos intervals lents per a alleugerir la GPU, tres de fluids per a recuperar detall. */
export function crearReguladorMobil() {
  let ratxa = 0;
  return (fps, escala) => {
    if (fps < 27) ratxa = Math.min(0, ratxa) - 1;
    else if (fps > 44) ratxa = Math.max(0, ratxa) + 1;
    else ratxa = 0;
    if (ratxa > -2 && ratxa < 3) return escala;
    const nova = ratxa < 0 ? Math.max(0.45, escala - (escala > ESCALES.baixa ? 0.1 : 0.05)) : Math.min(0.8, escala + (escala >= ESCALES.baixa ? 0.1 : 0.05));
    ratxa = 0;
    return Math.round(nova * 100) / 100;
  };
}


/** Qualitats que es dibuixen amb `image-rendering: pixelated`. */
const QUALITATS_PIXELADES = new Set(['retro']);

/** Color de fons del buit (fora del mapa). */
export const COLOR_FONS = 0x4a3a66;

/**
 * Crea el renderer, l'escena i la il·luminació base.
 * @param {object} ctx context del contracte
 * @returns {object} controlador de l'escena
 */
export function crearEscena(ctx) {
  const contenidor = document.getElementById('escena') ?? document.body;

  const renderer = new THREE.WebGLRenderer({
    // V-01b / ordre 15:03: la màxima qualitat possible manen les ordres.
    antialias: true,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  // Densitat de píxels nítida fins a 1,5 sense sobrecàrrega extrema en HiDPI 4K.
  const DPR_MAX = 1.5;
  const dpr = () => Math.max(1, Math.min(DPR_MAX, Number(globalThis.devicePixelRatio) || 1));
  renderer.setPixelRatio(dpr());
  // ACES Filmic: els colors no es cremen i les torxes mantenen el detall.
  if ('toneMapping' in renderer) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22; // contrast càlid sobre pedra, rajola i coure
  }
  // Una sola ombra direccional suau (1024×1024 cada 3 frames) per defecte en qualitat alta.
  const potOmbresReals = ctx?.config?.ombresReals !== false;
  renderer.shadowMap.enabled = potOmbresReals && ctx?.config?.qualitat !== 'baixa' && ctx?.config?.qualitat !== 'retro';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(COLOR_FONS, 1);
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;

  const llenç = renderer.domElement;
  llenç.style.display = 'block';
  llenç.style.width = '100%';
  llenç.style.height = '100%';
  llenç.style.imageRendering = 'auto'; // V-01: nítid per defecte; `retro` el pixela
  llenç.style.imageRendering = 'auto';
  llenç.style.touchAction = 'none';
  llenç.style.outline = 'none';
  llenç.setAttribute('tabindex', '0'); // per a rebre el teclat sense fer scroll
  if (getComputedStyle(contenidor).position === 'static') contenidor.style.position = 'relative';
  contenidor.appendChild(llenç);

  /* ── escena ── */
  const escena = new THREE.Scene();
  escena.background = new THREE.Color(COLOR_FONS);
  escena.fog = new THREE.FogExp2(0x4a3a66, 0.0045); // R11.2.2 · boira morada, mai negre pur

  /* ── llums (cap ombra: cost inútil ací) ── */
  const ambient = new THREE.AmbientLight(0x1a1024, 2.1);
  ambient.name = 'ambient_morada';

  const hemisferi = new THREE.HemisphereLight(0x4a3a6b, 0x0a0710, 0.5);
  hemisferi.name = 'hemisferi_fred';

  const freda = new THREE.DirectionalLight(0x9fb4e0, 0.85);
  freda.position.set(14, 26, 9);
  freda.name = 'llum_freda_dalt';

  // Llum de farciment càlida molt fluixa, perquè el morat no ho mengue tot.
  const farciment = new THREE.DirectionalLight(0xffb060, 0.22);
  farciment.position.set(-18, 12, -14);
  farciment.name = 'farciment_taronja';

  escena.add(ambient, hemisferi, freda, farciment);

  /** Grup arrel del motor: tot el que dibuixa el IAGUS viu ací. */
  const arrel = new THREE.Group();
  arrel.name = 'arrel_motor';
  escena.add(arrel);

  /* ── estat de mida i qualitat ── */
  const estat = {
    qualitat: normalitzaQualitat(ctx?.config?.qualitat),
    escala: 1,
    amplada: 1,
    alcada: 1,
    escalaFixada: typeof ctx?.config?.escalaInterna === 'number' ? ctx.config.escalaInterna : null,
  };
  estat.escala = estat.escalaFixada ?? ESCALES[estat.qualitat];

  /**
   * @param {unknown} qualitat
   * @returns {'alta'|'mitjana'|'baixa'|'nitida'}
   */
  function normalitzaQualitat(qualitat) {
    if (qualitat === 'baixa' || qualitat === 'alta' || qualitat === 'mitjana'
      || qualitat === 'nitida' || qualitat === 'retro') return qualitat;
    return 'alta';
  }

  /**
   * Mesura el contenidor i redimensiona el buffer intern i el canvas CSS.
   */
  function redimensionar() {
    pendent = false;
    const rect = contenidor.getBoundingClientRect();
    const amplada = Math.max(1, Math.round(rect.width || window.innerWidth));
    const alcada = Math.max(1, Math.round(rect.height || window.innerHeight));
    // La càmera necessita l'aspecte anterior per conservar el zoom en caselles.
    const aspecte = amplada / alcada;
    if (cameraRef.three && cameraRef.three.aspect !== aspecte) {
      if (cameraRef.ctl?.actualitzaAspecte) cameraRef.ctl.actualitzaAspecte(aspecte);
      else {
        cameraRef.three.aspect = aspecte;
        cameraRef.three.updateProjectionMatrix();
      }
    }
    estat.amplada = amplada;
    estat.alcada = alcada;
    const densitat = estat.qualitat === 'retro' ? 1 : dpr();
    if (renderer.getPixelRatio() !== densitat) renderer.setPixelRatio(densitat);
    const ampleIntern = Math.max(1, Math.round(amplada * estat.escala));
    const altIntern = Math.max(1, Math.round(alcada * estat.escala));
    if (llenç.width !== Math.floor(ampleIntern * densitat) || llenç.height !== Math.floor(altIntern * densitat)) {
      renderer.setSize(ampleIntern, altIntern, false);
    }
    llenç.style.width = `${amplada}px`;
    llenç.style.height = `${alcada}px`;
  }

  /**
   * Canvia la qualitat en calent (L3 ho aprofitarà per a equips fluixos).
   * @param {'alta'|'mitjana'|'baixa'|'nitida'|'retro'} qualitat
   */
  function posarQualitat(qualitat) {
    estat.qualitat = normalitzaQualitat(qualitat);
    estat.escala = estat.escalaFixada ?? ESCALES[estat.qualitat];
    // Les ombres reals només entren si s'han demanat explícitament (?ombres=1) i la qualitat no és baixa/retro.
    if (renderer.shadowMap) renderer.shadowMap.enabled = potOmbresReals && estat.qualitat !== 'baixa' && estat.qualitat !== 'retro';
    llenç.style.imageRendering = QUALITATS_PIXELADES.has(estat.qualitat) ? 'pixelated' : 'auto';
    redimensionar();
    if (typeof ctx?.log === 'function') ctx.log('motor', `qualitat: ${estat.qualitat} (escala ${estat.escala})`);
  }

  /**
   * D4 · radi mínim (unitats del món) perquè una malla projecte ombra.
   * Mesurat al zip de les 16:16: 0 → 331 draw calls · 0,5 → 201 · 0,8 → 131.
   * Amb 0,5 es queden sense ombra només els estris menuts (torxes, caramels,
   * contorns) i els braços de les criatures: cap d'ells dona una ombra que es
   * vega des del zoom del joc (13 caselles).
   */
  const RADI_MIN_OMBRA = 0.5;
  /** D4 · recompte de l'última passada de `prepararOmbres()`. */
  let ultimRecompte = { malles: 0, ombrejats: 0 };

  /**
   * V-01b · les ombres necessiten que les malles les demanen.
   * Es recorre l'arbre i es marquen els `Mesh` (no les partícules ni els sprites).
   * Es crida de tant en tant des del motor perquè les malles ixen a poc a poc.
   */
  function prepararOmbres() {
    if (!renderer.shadowMap?.enabled) return 0;
    let comptats = 0;
    let ombrejats = 0;
    escena.traverse((o) => {
      if (!o.isMesh || o.isSprite || o.isPoints || o.isLine) return;
      if (o.userData?.senseOmbra) return;
      // D4 · no totes les malles han de projectar ombra. Cada malla que ho fa
      // es torna a dibuixar a **cada** mapa d'ombra (3 al joc: 1 direccional +
      // 2 focus de torxa), i un clau de 6 cm no dona cap ombra que es vega:
      // només gasta draw calls. Es projecta només el que és prou gran.
      o.receiveShadow = true;
      const radi = radiMalla(o);
      const projecta = o.userData?.ombraForcada === true || radi >= RADI_MIN_OMBRA;
      o.castShadow = projecta;
      if (projecta) ombrejats++;
      comptats++;
    });
    ultimRecompte = { malles: comptats, ombrejats };
    return comptats;
  }

  /**
   * D4 · radi de l'esfera que embolcalla la malla, en unitats del món i tenint
   * en compte l'escala. Es calcula una vegada i es guarda al `userData`, que
   * les malles no es mouen de mida.
   */
  function radiMalla(o) {
    if (typeof o.userData._radi === 'number') return o.userData._radi;
    let radi = 0;
    try {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      radi = (o.geometry.boundingSphere?.radius ?? 0) * Math.max(
        Math.abs(o.scale.x), Math.abs(o.scale.y), Math.abs(o.scale.z), 0.0001);
    } catch { radi = 0; }
    o.userData._radi = radi;
    return radi;
  }

  /** D4 · quants objectes projecten ombra de veritat (per a la targeta F3). */
  function recompteOmbres() {
    return { ...ultimRecompte };
  }

  /**
   * D4 · els mapes d'ombra no es refer fan a cada fotograma.
   * Cada mapa torna a dibuixar tots els objectes que projecten ombra: amb 2
   * focus de torxa són dos passades senceres més. Refent-los **un de cada
   * tres** fotogrames el joc ensenya exactament la mateixa imatge (una ombra
   * de mig fotograma no es percep) i estalvia dos terços d'eixes passades.
   */
  const OMBRES_CADA_FOTOGRAMES = 3;
  let comptadorOmbres = 0;

  /**
   * D4 · s'ha de cridar **una vegada per fotograma**, tant si dibuixa el
   * `render()` de davall com si dibuixa el postprocessament (que és el cas
   * normal: el composer fa el seu propi `renderer.render` i aleshores
   * `render()` d'ací no s'executa mai).
   */
  function prepararFotograma() {
    if (pendent) redimensionar();
    const sm = renderer.shadowMap;
    if (!sm?.enabled || OMBRES_CADA_FOTOGRAMES <= 1) return;
    sm.autoUpdate = false;
    comptadorOmbres = (comptadorOmbres + 1) % OMBRES_CADA_FOTOGRAMES;
    if (comptadorOmbres === 0) sm.needsUpdate = true;
  }

  /** Dibuixa un fotograma. */
  function render() {
    if (!cameraRef.three) return;
    prepararFotograma();
    renderer.render(escena, cameraRef.three);
  }

  // La càmera l'assigna `camera.js` (és el motor qui decidix quan i com).
  const cameraRef = { three: null, ctl: null };

  // Canviar la mida del llenç l'esborra. Esperem fins que el motor el torne a pintar.
  const regular = crearReguladorMobil();
  let pendent = false;
  function enRedimensio() {
    pendent = true;
  }
  window.addEventListener('resize', enRedimensio);
  let observador = null;
  if (typeof ResizeObserver !== 'undefined') {
    observador = new ResizeObserver(enRedimensio);
    observador.observe(contenidor);
  }

  redimensionar();

  /** Allibera el render i el canvas. */
  function destruir() {
    window.removeEventListener('resize', enRedimensio);
    observador?.disconnect();
    renderer.dispose();
    llenç.remove();
  }

  return {
    escena,
    renderer,
    arrel,
    llenç,
    contenidor,
    llums: { ambient, hemisferi, freda, farciment },
    estat,
    cameraRef,
    redimensionar,
    posarQualitat,
    ajustarEscalaMobil(fps) {
      if (!ctx.config?.tactil || estat.qualitat !== 'baixa' || estat.escalaFixada != null) {
        regular(30, estat.escala);
        return;
      }
      const escala = regular(fps, estat.escala);
      if (escala === estat.escala) return;
      estat.escala = escala;
      pendent = true;
    },
    prepararOmbres,
    get pixelRatio() {
      return renderer.getPixelRatio();
    },
    get ombres() {
      return !!renderer.shadowMap?.enabled;
    },
    render,
    prepararFotograma,
    recompteOmbres,
    destruir,
    get qualitat() {
      return estat.qualitat;
    },
    get escala() {
      return estat.escala;
    },
    get amplada() {
      return estat.amplada;
    },
    get alcada() {
      return estat.alcada;
    },
  };
}

export default crearEscena;
