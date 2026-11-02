/**
 * marques.js — «On has dit que caven?» (BUG-CAVAR · 22:45, IAGUS)
 * =================================================================
 * La persona es queixava que **no es veia quina paret havia marcat**: el joc
 * la tenyia d'un groc al 45 % que damunt de la roca morada no es notava. Ací
 * hi ha una marca que no es pot perdre:
 *
 *   · un **eix de llum daurat** que puja del sostre de la paret marcada,
 *   · una **anella brillant** sobre la cara de dalt (o damunt del sòl si és
 *     una casella de terra),
 *   · una **icona de pic** onejant, sempre de cara a la càmera.
 *
 * Tot va en **una sola crida de dibuix per element** (una `InstancedMesh` per
 * a cada cosa, capacitat 64) i no toca cap fitxer d'un altre agent: es llig el
 * mapa pel contracte (`mapa.marcat(x, z)`) i prou.
 *
 * Cost: quan no hi ha res marcat, `count = 0` i no costa cap crida.
 */

import * as THREE from 'three';
import { ALT_MUR } from '../nucli/contracte.js';

const CAPACITAT = 64;
/** Cada quant es torna a llegir el mapa (segons). */
const REFRESC = 0.15;
const COLOR_MARCA = 0xffd24a;
const COLOR_MARCA_ALT = 0xfff0b0;
/** Pulsacions per segon. */
const PULSACIO = 1.35;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _escala = new THREE.Vector3();

/**
 * Dibuixa la icona del pic en un canvas xicotet i el torna com a textura.
 * Res de fitxers: si no hi ha textura, no hi ha marca.
 */
function texturaPic() {
  const mida = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = mida;
  const g = cv.getContext('2d');
  if (!g) return null;
  g.clearRect(0, 0, mida, mida);
  g.lineCap = 'round';
  // Disc fosc de fons: la icona ha de llegir-se damunt de roca clara o fosca.
  g.beginPath();
  g.arc(32, 32, 30, 0, Math.PI * 2);
  g.fillStyle = 'rgba(22,13,30,0.82)';
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = '#ffd24a';
  g.stroke();

  // El pic, en daurat ple (a 30 px de pantalla el blanc es desfà; el daurat no).
  const capDePic = () => {
    g.beginPath();
    g.moveTo(11, 27);
    g.quadraticCurveTo(32, 12, 53, 27);
  };
  const manec = () => {
    g.beginPath();
    g.moveTo(32, 32);
    g.lineTo(32, 53);
  };
  // Rivet fosc primer, daurat damunt: així es llig damunt de qualsevol fons.
  capDePic(); g.lineWidth = 16; g.strokeStyle = '#2a1c05'; g.stroke();
  manec();   g.lineWidth = 14; g.strokeStyle = '#2a1c05'; g.stroke();
  capDePic(); g.lineWidth = 11; g.strokeStyle = '#ffd24a'; g.stroke();
  manec();   g.lineWidth = 9;  g.strokeStyle = '#ffd24a'; g.stroke();
  // Les dos puntes.
  g.fillStyle = '#fff3c4';
  g.beginPath(); g.arc(11, 27, 4.2, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(53, 27, 4.2, 0, Math.PI * 2); g.fill();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * @param {object} ctx context del contracte (només es llig `ctx.mapa`)
 * @param {object} escenaCtl el controlador de l'escena del motor
 */
export function crearMarques(ctx, escenaCtl) {
  const arrel = escenaCtl?.arrel ?? escenaCtl?.escena;
  const grup = new THREE.Group();
  grup.name = 'marques_visibles';
  grup.userData.modul = 'marques';
  arrel?.add?.(grup);

  /* ── geometries ──────────────────────────────────────────────────────── */
  // Eix de llum: cilindre prim, sense taps i desplaçat perquè la base estiga a y=0.
  const geoEix = new THREE.CylinderGeometry(0.11, 0.30, 3.4, 10, 1, true);
  geoEix.translate(0, 1.7, 0);
  // Anella sobre la cara de dalt de la paret.
  const geoAnell = new THREE.RingGeometry(0.30, 0.50, 18);
  geoAnell.rotateX(-Math.PI / 2);
  // La icona (un quad que mira a càmera).
  const geoIcona = new THREE.PlaneGeometry(0.78, 0.78);

  const matEix = new THREE.MeshBasicMaterial({
    color: COLOR_MARCA,
    transparent: true,
    opacity: 0.10,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  matEix.name = 'mat_marca_eix';
  const matAnell = new THREE.MeshBasicMaterial({
    color: COLOR_MARCA,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  matAnell.name = 'mat_marca_anell';
  const texIcona = texturaPic();
  const matIcona = new THREE.MeshBasicMaterial({
    map: texIcona ?? null,
    color: texIcona ? 0xffffff : COLOR_MARCA,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    alphaTest: 0.12,
    toneMapped: false,
    // La icona ha de vore's SEMPRE: si queda darrere d'una paret o del fum,
    // no servix per a res. Per això va damunt de tot i no escriu profunditat.
    depthTest: false,
    depthWrite: false,
  });
  matIcona.name = 'mat_marca_icona';

  const malla = (geometria, material, nom) => {
    const m = new THREE.InstancedMesh(geometria, material, CAPACITAT);
    m.name = nom;
    m.count = 0;
    m.frustumCulled = false; // la marca es mou i les caixes no es recalculen
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = false;
    m.receiveShadow = false;
    grup.add(m);
    return m;
  };

  const eixos = malla(geoEix, matEix, 'marques_eixos');
  const anells = malla(geoAnell, matAnell, 'marques_anells');
  const icones = malla(geoIcona, matIcona, 'marques_icones');
  icones.renderOrder = 999;

  /* ── estat ───────────────────────────────────────────────────────────── */
  /** @type {Array<{x:number, z:number, solid:boolean}>} */
  let marques = [];
  let tRefresc = REFRESC; // força la primera lectura
  let t = 0;

  /**
   * Torna a llegir el mapa. Barat: 48×48 lectures de `marcat()` i prou, cada
   * 0,15 s. Si el mapa encara no està muntat, no fa res.
   */
  function rellegir() {
    const mapa = ctx?.mapa;
    if (!mapa || typeof mapa.marcat !== 'function') { marques = []; return; }
    const A = mapa.amplada ?? 48;
    const C = mapa.alcada ?? 48;
    const noves = [];
    for (let z = 0; z < C && noves.length < CAPACITAT; z++) {
      for (let x = 0; x < A && noves.length < CAPACITAT; x++) {
        if (!mapa.marcat(x, z)) continue;
        if (typeof mapa.revelat === 'function' && !mapa.revelat(x, z)) continue;
        const solid = typeof mapa.esSolid === 'function' ? !!mapa.esSolid(x, z) : true;
        noves.push({ x, z, solid });
      }
    }
    marques = noves;
  }

  /**
   * @param {number} dt segons
   * @param {object} [camera] la càmera, per a girar les icones cap a ella
   */
  function actualitzar(dt, camera) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    t += d;
    tRefresc += d;
    if (tRefresc >= REFRESC) { tRefresc = 0; rellegir(); }

    const n = marques.length;
    if (n === 0) {
      if (eixos.count !== 0) { eixos.count = 0; anells.count = 0; icones.count = 0; }
      grup.visible = false;
      return;
    }
    grup.visible = true;

    // El pols: una mica de respiració perquè l'ull hi caiga.
    const pols = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * PULSACIO);
    const escalaAnell = 0.92 + 0.16 * pols;
    const opacitatEix = 0.08 + 0.09 * pols;
    matEix.opacity = opacitatEix;
    matAnell.opacity = 0.80 + 0.20 * pols;

    const gir = camera?.quaternion ?? null;
    for (let i = 0; i < n; i++) {
      const m = marques[i];
      const cx = m.x + 0.5;
      const cz = m.z + 0.5;
      const yBase = m.solid ? ALT_MUR + 0.03 : 0.03;

      // Eix de llum (el cilindre ja arranca a y=0 local).
      _pos.set(cx, yBase, cz);
      _escala.set(1, 1, 1);
      _m.compose(_pos, _q.identity(), _escala);
      eixos.setMatrixAt(i, _m);

      // Anella sobre la cara de dalt.
      _pos.set(cx, yBase + 0.05, cz);
      _escala.set(escalaAnell, 1, escalaAnell);
      _m.compose(_pos, _q.identity(), _escala);
      anells.setMatrixAt(i, _m);

      // Icona de pic: oneja amunt i avall, mira a la càmera i —molt important—
      // **no canvia de tamany a pantalla** encara que la càmera s'allunye: si
      // a 13 caselles es veu, a 25 també s'ha de vore. Es calcula l'escala a
      // partir de la distància a la càmera (la icona fa sempre ~34 px).
      const oneig = Math.sin(t * 2.1 + i * 0.7) * 0.12;
      const yIcona = yBase + (m.solid ? 2.2 : 1.5) + oneig;
      _pos.set(cx, yIcona, cz);
      let escalaIcona = 1;
      if (camera) {
        const dx = _pos.x - camera.position.x;
        const dy = _pos.y - camera.position.y;
        const dz = _pos.z - camera.position.z;
        const dist = Math.hypot(dx, dy, dz);
        // 0,85 unitats de món per cada 10 de distància ≈ 34 px amb esta càmera.
        escalaIcona = Math.max(0.55, Math.min(3.2, dist * 0.085));
      }
      _escala.set(escalaIcona, escalaIcona, escalaIcona);
      _m.compose(_pos, gir ?? _q.identity(), _escala);
      icones.setMatrixAt(i, _m);
    }
    eixos.count = n;
    anells.count = n;
    icones.count = n;
    eixos.instanceMatrix.needsUpdate = true;
    anells.instanceMatrix.needsUpdate = true;
    icones.instanceMatrix.needsUpdate = true;
  }

  function estadistiques() {
    return {
      marques: marques.length,
      capacitat: CAPACITAT,
      crides: marques.length ? 3 : 0,
      visibles: grup.visible,
    };
  }

  function destruir() {
    for (const g of [geoEix, geoAnell, geoIcona]) g.dispose?.();
    for (const m of [matEix, matAnell, matIcona]) m.dispose?.();
    texIcona?.dispose?.();
    for (const mallaMesh of [eixos, anells, icones]) {
      mallaMesh.dispose?.();
      mallaMesh.removeFromParent?.();
    }
    grup.removeFromParent?.();
  }

  return { grup, actualitzar, estadistiques, destruir };
}
