/**
 * ambient.js — V-11 · «que la partida semble de pel·lícula» (IAGUS)
 * =================================================================
 * Tot el que fa que l'aire es veja, sense tocar cap fitxer d'un altre agent.
 * Tres coses, totes dibuixades en **una sola crida cada una**:
 *
 *   · `raigs`  — feixos de llum suaus que baixen de les torxes i de la Perola.
 *                Seguixen les llums que el motor encén (`torxes.js` i
 *                `llums_sala.js`), així que no inventen foc on no n'hi ha.
 *   · `pols`   — motes de pols en suspensió, derivant a poc a poc dins d'un
 *                cilindre al voltant de la càmera. Sempre n'hi ha a la vora.
 *   · `vapor`  — el fum de la Perola: puffs que pugen, creixen i es desfan.
 *
 * Regles que seguix:
 *   - **La llegibilitat mana**: tot és additiu i molt fluix; si una cosa tapa
 *     una criatura, està mal feta.
 *   - **Barat**: 3 crides en qualitat alta, 2 en baixa, 0 si s'apaga.
 *   - **Sense fitxers**: les textures (mota i puff) es pinten amb canvas.
 *   - Si el motor no troba les llums, no passa res: es queda sense raigs.
 *
 * El color grading càlid/fred i el «desenfocament suau» de prop **no** es fan
 * ací: es fa per l'API pública de `postproces.js` (`regularRetoc`, `regularBloom`),
 * que és de CAIXA i no es toca.
 */

import * as THREE from 'three';

/** Motes de pols en qualitat alta (la meitat en baixa). */
const MOTES_ALTA = 420;
const MOTES_BAIXA = 150;
/** Radi i altura del cilindre on es mou la pols al voltant de la càmera. */
const POLS_RADI = 15;
const POLS_ALTURA = 11;
/** Puffs de vapor de la Perola. */
const PUFFS = 26;
/** El vapor arranca damunt de la boca de la Perola i puja prou per a vore's. */
// A 52° de càmera, el que puja més d'una unitat i mitja de la boca de la Perola
// se'n va per dalt de la pantalla: el vapor ha de quedar-se arran de perola.
const VAPOR_ALCADA = 1.15;
const VAPOR_ARREL = 1.30;
/** Feixos de llum: es dibuixen com a màxim els de les 12 llums actives + Perola. */
const MAX_RAIGS = 13;
/** Cada quant es tornen a buscar les llums (segons). */
const REFRESC_LLUMS = 0.5;

const _pos = new THREE.Vector3();
const _escala = new THREE.Vector3();
const _color = new THREE.Color();

/** Una mota de pols: un punt suau pintat amb canvas (sense fitxers). */
function texturaMota() {
  const mida = 32;
  const cv = document.createElement('canvas');
  cv.width = cv.height = mida;
  const g = cv.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(mida / 2, mida / 2, 0, mida / 2, mida / 2, mida / 2);
  grad.addColorStop(0, 'rgba(255,246,220,1)');
  grad.addColorStop(0.45, 'rgba(255,238,200,0.55)');
  grad.addColorStop(1, 'rgba(255,230,190,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, mida, mida);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Un puff de fum: borrumball suaument irregular, també pintada amb canvas. */
function texturaPuff() {
  const mida = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = mida;
  const g = cv.getContext('2d');
  if (!g) return null;
  // Tres borrims desplaçats: així no pareix un cercle perfecte.
  for (const [cx, cy, r, a] of [[32, 34, 26, 0.34], [24, 28, 18, 0.20], [41, 27, 16, 0.17]]) {
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, `rgba(255,242,225,${a})`);
    grad.addColorStop(0.6, `rgba(248,232,214,${a * 0.45})`);
    grad.addColorStop(1, 'rgba(240,225,205,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @param {object} ctx context del contracte
 * @param {object} escenaCtl escena del motor
 * @param {object} [opcions]
 * @param {() => object|null} [opcions.postproces] per al retoc de color (opcional)
 */
export function crearAmbient(ctx, escenaCtl, opcions = {}) {
  const arrel = escenaCtl?.arrel ?? escenaCtl?.escena;
  const obtenirPostproces = opcions.postproces ?? (() => null);

  const grup = new THREE.Group();
  grup.name = 'ambient';
  grup.userData.modul = 'ambient';
  arrel?.add?.(grup);

  let t = 0;
  let qualitat = escenaCtl?.qualitat ?? ctx?.config?.qualitat ?? 'alta';
  const esBaixa = () => qualitat === 'baixa' || qualitat === 'retro';

  /* ───────────────────────── 1 · pols en suspensió ───────────────────────── */

  const texMota = texturaMota();
  const MAX_MOTES = MOTES_ALTA;
  const posMotes = new Float32Array(MAX_MOTES * 3);
  const faseMotes = new Float32Array(MAX_MOTES);
  const radiMotes = new Float32Array(MAX_MOTES);
  const angleMotes = new Float32Array(MAX_MOTES);
  const velMotes = new Float32Array(MAX_MOTES);
  // Repartiment inicial: un disc amb altura, al voltant de (0,0) — es reubicarà
  // al voltant de la càmera a la primera actualització.
  for (let i = 0; i < MAX_MOTES; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * POLS_RADI;
    angleMotes[i] = a;
    radiMotes[i] = r;
    velMotes[i] = 0.10 + Math.random() * 0.22;
    faseMotes[i] = Math.random() * POLS_ALTURA;
    posMotes[i * 3] = Math.cos(a) * r;
    posMotes[i * 3 + 1] = faseMotes[i];
    posMotes[i * 3 + 2] = Math.sin(a) * r;
  }
  const geoPols = new THREE.BufferGeometry();
  geoPols.setAttribute('position', new THREE.BufferAttribute(posMotes, 3));
  const matPols = new THREE.PointsMaterial({
    map: texMota ?? null,
    color: 0xffe9c4,
    size: 0.085,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  matPols.name = 'mat_pols';
  const pols = new THREE.Points(geoPols, matPols);
  pols.name = 'ambient_pols';
  pols.frustumCulled = false;
  grup.add(pols);

  /* ─────────────────────── 2 · feixos de llum de les torxes ─────────────── */

  // Con obert, amb la punta dalt: la llum «baixa» cap al terra.
  const geoRaig = new THREE.ConeGeometry(1.55, 4.8, 12, 1, true);
  geoRaig.translate(0, -2.4, 0); // la punta queda a l'origen
  const matRaig = new THREE.MeshBasicMaterial({
    color: 0xffc27a,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: true,
  });
  matRaig.name = 'mat_raig';
  const raigs = new THREE.InstancedMesh(geoRaig, matRaig, MAX_RAIGS);
  raigs.name = 'ambient_raigs';
  raigs.count = 0;
  raigs.frustumCulled = false;
  raigs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  grup.add(raigs);

  /** Posicions de les llums que encén el motor (es refresquen cada 0,5 s). */
  let puntsLlum = [];
  let tRefresc = REFRESC_LLUMS;

  function rellegirLlums() {
    const escena = escenaCtl?.escena;
    if (!escena) { puntsLlum = []; return; }
    const trobades = [];
    escena.traverse((o) => {
      if (!o.isLight || !o.visible) return;
      if (!(o.intensity > 0.05)) return;
      if (o.name?.startsWith('llum_torxa') || o.name === 'llum_perola') {
        trobades.push({ x: o.position.x, y: o.position.y, z: o.position.z, intensitat: o.intensity, nom: o.name });
      }
    });
    // Les més fortes primer (la Perola sol ser la més intensa de llarg).
    trobades.sort((a, b) => b.intensitat - a.intensitat);
    puntsLlum = trobades.slice(0, MAX_RAIGS);
  }

  function actualitzarRaigs() {
    const n = puntsLlum.length;
    if (n === 0) { raigs.count = 0; return; }
    for (let i = 0; i < n; i++) {
      const p = puntsLlum[i];
      // Els feixos respiren una mica, desfasats, com la flama.
      const pols1 = Math.sin(t * 2.7 + i * 1.3) * 0.5 + Math.sin(t * 6.1 + i) * 0.25;
      const escala = (p.nom === 'llum_perola' ? 1.25 : 1) * (1 + pols1 * 0.08);
      _pos.set(p.x, p.y + 0.15, p.z);
      _escala.set(escala, escala, escala);
      const m = new THREE.Matrix4();
      m.compose(_pos, new THREE.Quaternion(), _escala);
      raigs.setMatrixAt(i, m);
    }
    raigs.count = n;
    raigs.instanceMatrix.needsUpdate = true;
    // La intensitat del feix acompanya la mitjana de les llums.
    const mitjana = puntsLlum.reduce((a, p) => a + p.intensitat, 0) / n;
    matRaig.opacity = Math.min(0.13, 0.02 + mitjana * 0.011);
  }

  /* ───────────────────────── 3 · vapor de la Perola ─────────────────────── */

  const texPuff = texturaPuff();
  const matVapor = new THREE.MeshBasicMaterial({
    map: texPuff ?? null,
    color: 0xffffff,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    // El vapor va amb barreja NORMAL, no additiva: damunt de la pell rosa de la
    // Perola, sumar llum no es notava; un fum clar sí que es veu, i damunt de la
    // roca fosca també. És el mateix truc que el fum de les pel·lícules.
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    fog: true,
  });
  matVapor.name = 'mat_vapor';
  const geoPuff = new THREE.PlaneGeometry(1, 1);
  const vapor = new THREE.InstancedMesh(geoPuff, matVapor, PUFFS);
  vapor.name = 'ambient_vapor';
  vapor.count = 0;
  vapor.frustumCulled = false;
  vapor.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  vapor.renderOrder = 3;
  vapor.userData.modul = 'ambient';
  grup.add(vapor);
  // Un color per instància: fa la vida del puff (naix transparent, es desfà).
  vapor.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3).fill(1), 3);
  vapor.instanceColor.setUsage(THREE.DynamicDrawUsage);

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();

  /** Posició de la Perola (es busca a l'escena; si no hi és, no hi ha vapor). */
  let perola = null;
  let tPerola = 0;

  function trobarPerola() {
    const escena = escenaCtl?.escena;
    if (!escena) return null;
    // 1) La llum de la Perola està clavada damunt d'ella: és la referència bona.
    const llum = puntsLlum.find((p) => p.nom === 'llum_perola');
    if (llum) return { x: llum.x, y: llum.y - 1.35, z: llum.z };
    // 2) Si no hi ha llum (sala encara no feta), el moble, mesurat per la seua caixa.
    let trobada = null;
    escena.traverse((o) => {
      if (trobada || o.name !== 'moble_perola') return;
      const caixa = new THREE.Box3().setFromObject(o);
      if (caixa.isEmpty()) return;
      caixa.getCenter(_pos);
      trobada = { x: _pos.x, y: _pos.y, z: _pos.z };
    });
    return trobada;
  }

  /**
   * El vapor: cada puff puja, creix i es desfà. Les cares miren a la càmera
   * **per instància** (no es gira la malla: girar-la mouria tots els puffs al
   * voltant de l'origen del món, que és justament l'errada que vaig fer primer).
   */
  function actualitzarVapor(camera) {
    if (!perola) { vapor.count = 0; return; }
    const gir = camera?.quaternion ?? _q.identity();
    const arr = vapor.instanceColor.array;
    for (let i = 0; i < PUFFS; i++) {
      const cicle = ((t * 0.16 + i / PUFFS) % 1 + 1) % 1;
      // S'escampa cap als costats mentres puja: així es veu fins i tot quan la
      // càmera mira de dalt.
      const escamp = 0.27 + cicle * 0.85;
      const oneig = Math.sin(t * 0.9 + i * 2.1) * 0.26;
      const x = perola.x + oneig + Math.cos(i * 2.4) * escamp;
      const z = perola.z + Math.cos(t * 0.7 + i * 1.7) * 0.24 + Math.sin(i * 2.4) * escamp;
      const y = perola.y + VAPOR_ARREL + cicle * VAPOR_ALCADA;

      const vida = Math.sin(cicle * Math.PI) ** 1.25;
      _pos.set(x, y, z);
      const mida = (0.32 + cicle * 0.84) * Math.sqrt(vida);
      _escala.set(mida * 0.62, mida * 1.45, mida);
      _m.compose(_pos, gir, _escala);
      vapor.setMatrixAt(i, _m);
      // Brúixola cap al blanc càlid; la vida del puff la marca la textura (alpha).
      arr[i * 3] = 1.0;
      arr[i * 3 + 1] = 0.97;
      arr[i * 3 + 2] = 0.94;
    }
    vapor.count = PUFFS;
    vapor.instanceMatrix.needsUpdate = true;
    vapor.instanceColor.needsUpdate = true;
  }

  /* ───────────────────────── retoc de color (V-11) ───────────────────────── */

  let retocAplicat = false;
  let ultimZoom = null;

  /**
   * El color grading càlid/fred i el «desenfocament suau» de prop, per l'API
   * pública de postproces (no es toca el fitxer). El càlid ja existix (`to`);
   * el que faig és donar-li una mica més de cos i, quan la càmera s'arrima
   * (zoom < 9 caselles), pujar el bloom i la vinyeta: així el que està lluny
   * es queda suau, com en una pel·lícula.
   */
  function aplicarRetoc(zoomCaselles) {
    const post = obtenirPostproces();
    if (!post) return;
    const proper = Number.isFinite(zoomCaselles) && zoomCaselles > 0 && zoomCaselles < 9;
    if (retocAplicat && proper === ultimZoom) return;
    retocAplicat = true;
    ultimZoom = proper;
    try {
      if (proper) {
        post.regularRetoc?.({ to: 0.32, vinyeta: 0.22 });
        post.regularBloom?.(0.36, 0.74);
      } else {
        post.regularRetoc?.({ to: 0.11, vinyeta: 0.28 });
        post.regularBloom?.(0.20, 0.90);
      }
    } catch {
      /* el postprocessament és opcional: si peta, el joc seguix */
    }
  }

  /* ───────────────────────────── cicle ──────────────────────────────────── */

  /**
   * @param {number} dt segons
   * @param {object} [camera] càmera de three
   * @param {number} [zoomCaselles] caselles d'ample que es veuen
   */
  function actualitzar(dt, camera, zoomCaselles) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    t += d;

    tRefresc += d;
    if (tRefresc >= REFRESC_LLUMS) { tRefresc = 0; rellegirLlums(); }

    tPerola += d;
    if (!perola && tPerola > 1.0) { tPerola = 0; perola = trobarPerola(); }

    /* pols: deriven i es reenrotllen al voltant de la càmera */
    const cx = camera?.position?.x ?? 24;
    const cz = camera?.position?.z ?? 24;
    const visibles = esBaixa() ? MOTES_BAIXA : MAX_MOTES;
    const arr = geoPols.attributes.position.array;
    for (let i = 0; i < MAX_MOTES; i++) {
      if (i >= visibles) { arr[i * 3 + 1] = -1000; continue; }
      faseMotes[i] += velMotes[i] * d;
      if (faseMotes[i] > POLS_ALTURA) faseMotes[i] -= POLS_ALTURA;
      angleMotes[i] += d * 0.035;
      const r = radiMotes[i];
      arr[i * 3] = cx + Math.cos(angleMotes[i]) * r;
      arr[i * 3 + 1] = faseMotes[i] + Math.sin(t * 0.6 + i) * 0.06;
      arr[i * 3 + 2] = cz + Math.sin(angleMotes[i]) * r;
    }
    geoPols.attributes.position.needsUpdate = true;

    /* raigs i vapor */
    if (esBaixa()) {
      raigs.count = 0;
      vapor.count = 0;
    } else {
      actualitzarRaigs();
      actualitzarVapor(camera);
    }

    aplicarRetoc(zoomCaselles);
  }

  /** Apagar/encendre tot l'ambient (per a la qualitat automàtica o una prova). */
  function posarActiu(actiu) {
    const ences = actiu !== false;
    grup.visible = ences;
    return ences;
  }

  function estadistiques() {
    return {
      actiu: grup.visible,
      crides: grup.visible ? (1 + (raigs.count ? 1 : 0) + (vapor.count ? 1 : 0)) : 0,
      motes: esBaixa() ? MOTES_BAIXA : MAX_MOTES,
      raigs: raigs.count,
      puffs: vapor.count,
      perola: perola ? { x: +perola.x.toFixed(2), z: +perola.z.toFixed(2) } : null,
      retoc: retocAplicat ? { prop: ultimZoom, to: ultimZoom ? 0.32 : 0.11 } : null,
    };
  }

  function destruir() {
    geoPols.dispose?.();
    matPols.dispose?.();
    texMota?.dispose?.();
    geoRaig.dispose?.();
    matRaig.dispose?.();
    raigs.removeFromParent?.();
    geoPuff.dispose?.();
    matVapor.dispose?.();
    texPuff?.dispose?.();
    vapor.removeFromParent?.();
    vapor.dispose?.();
    pols.removeFromParent?.();
    grup.removeFromParent?.();
  }

  return {
    grup,
    actualitzar,
    posarActiu,
    estadistiques,
    destruir,
    /** Canvi de qualitat (l'usa la qualitat automàtica del motor). */
    posarQualitat(q) { qualitat = q; },
  };
}

export default crearAmbient;
