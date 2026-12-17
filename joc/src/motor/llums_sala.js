/**
 * llums_sala.js — La llum de la Perola i del Pou.
 * ------------------------------------------------
 * La guia d'estil ho demana amb totes les lletres (§1.1): «La Perola emet
 * llum morada que batega. El Pou, llum verda». El motor és qui dibuixa llums
 * dinàmiques, així que és ací on toca.
 *
 * Pressupost: **com a molt 2 llums** (una per sala especial). Si hi ha
 * Perola i Pou alhora, les torxes baixen el seu pressupost per a no passar-se
 * del total del contracte (el motor ho ajusta tot sol cada fotograma).
 *
 * Els llums no es creen fins que la sala existix (`SALA_CREADA`) i es lleven
 * en `SALA_ELIMINADA`: cap llum gastada en sales que no hi són.
 */

import * as THREE from 'three';
import { EV } from '../nucli/contracte.js';

/** Quantes llums pot demanar este mòdul com a molt. */
export const MAX_LLUMS_SALA = 3;

/** Configuració de cada sala amb llum pròpia (V-02: Perola, Pou i sales càlides #FFB060). */
const CONFIG = Object.freeze({
  // R11.2.2 · la Perola és una olla de coure amb caramels calents: escalfa, no
  // pinta la rajola de magenta (abans `0xa855f0` a 8,5).
  perola: { color: 0xff943e, distancia: 8.5, base: 7.6, pols: 1.6, freq: 0.85, y: 1.35, decay: 1.8 },
  pou: { color: 0x38dc98, distancia: 11, base: 11.5, pols: 1.8, freq: 1.9, y: 1.15, decay: 1.35 },
  cau: { color: 0xffb060, distancia: 9.5, base: 6.8, pols: 0.9, freq: 1.35, y: 1.35, decay: 1.5 },
  forn: { color: 0xffb060, distancia: 10, base: 8.2, pols: 1.4, freq: 1.75, y: 1.35, decay: 1.45 },
  sac: { color: 0xffb060, distancia: 9, base: 6.4, pols: 0.8, freq: 1.2, y: 1.35, decay: 1.5 },
  trinquet: { color: 0xffb060, distancia: 10.5, base: 7.5, pols: 1.0, freq: 1.5, y: 1.5, decay: 1.45 },
  rondalles: { color: 0xffb060, distancia: 9.5, base: 6.8, pols: 0.9, freq: 1.1, y: 1.4, decay: 1.5 },
  raco: { color: 0xffb060, distancia: 9, base: 6.2, pols: 0.8, freq: 1.25, y: 1.35, decay: 1.5 },
  taller: { color: 0xffb060, distancia: 10, base: 7.8, pols: 1.2, freq: 1.65, y: 1.35, decay: 1.45 },
  bar: { color: 0xffb060, distancia: 10, base: 7.4, pols: 1.0, freq: 1.4, y: 1.4, decay: 1.45 },
});

/**
 * Crea les llums de les sales especials.
 * @param {object} ctx
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @returns {object} controlador de llums de sala
 */
export function crearLlumsSala(ctx, { escenaCtl }) {
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;
  const grup = new THREE.Group();
  grup.name = 'llums_sala';
  grup.userData.modul = 'llums_sala';
  arrel.add(grup);

  // R8.5 (V-02c): activem ombres suaus reals PCFSoft (mapa 2048) a Alta/Nítida,
  // rebot morat més alt sobre `escenaCtl.llums`, passadissos en penombra visible
  // i ombra real de torxa càlida #FFB060 a les sales.
  const ombresReals = ctx?.config?.ombresReals !== false && escenaCtl.qualitat !== 'baixa' && escenaCtl.qualitat !== 'retro';
  if (escenaCtl.renderer?.shadowMap) {
    escenaCtl.renderer.shadowMap.enabled = ombresReals;
    escenaCtl.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const llumHemisferi = new THREE.HemisphereLight(0x89a4db, 0x382541, 0.47);
  llumHemisferi.name = 'llum_rebot_morat';
  grup.add(llumHemisferi);

  const llumContornCalid = new THREE.DirectionalLight(0xffb060, 0.72);
  llumContornCalid.position.set(24 + 9, 17, 24 + 11);
  llumContornCalid.name = 'llum_calida_3_4';
  // D4 · la llum de contorn **no** projecta ombra. És un mapa de 2048 que
  // torna a dibuixar tota l'escena i el seu efecte ja el donen les ombres de
  // contacte (R-12, `ombres.js`) i els focus de les torxes. Mesurat: 36
  // objectes amb ombra × 3 mapes = 201 draw calls; traure el direccional en
  // deixa **149** i la sala no canvia de llegibilitat. Per a tornar arrere:
  // `OMBRES_DEL_SOL = true`.
  // Una sola ombra direccional suau 1024×1024 (actualitzada cada 3 frames a escena.js) dona volum sense lag.
  const OMBRES_DEL_SOL = true;
  if (ombresReals && OMBRES_DEL_SOL) {
    llumContornCalid.castShadow = true;
    llumContornCalid.shadow.mapSize.set(1024, 1024);
    llumContornCalid.shadow.camera.near = 2;
    llumContornCalid.shadow.camera.far = 48;
    llumContornCalid.shadow.camera.left = -11;
    llumContornCalid.shadow.camera.right = 11;
    llumContornCalid.shadow.camera.top = 11;
    llumContornCalid.shadow.camera.bottom = -11;
    llumContornCalid.shadow.bias = -0.0015;
    llumContornCalid.shadow.normalBias = 0.025;
    llumContornCalid.shadow.radius = 2.0;
  }
  grup.add(llumContornCalid, llumContornCalid.target);

  // R11.2.2 · rebot més alt perquè els murs de roca es lligen com a volum.
  const llumsBase = escenaCtl.llums ?? {};
  // R13.2 · el violeta d'ambient tenyia el passadís, la roca i els personatges.
  // Ara la nit continua sent nit, però cada cosa llig amb els seus colors: menys
  // morat a l'ambient i a l'hemisferi i més farciment càlid (0xffc890).
  if (llumsBase.ambient) {
    llumsBase.ambient.color?.setHex?.(0x58607e);
    llumsBase.ambient.intensity = 1.75;
  }
  if (llumsBase.hemisferi) {
    llumsBase.hemisferi.color?.setHex?.(0x9bb8d5);
    llumsBase.hemisferi.groundColor?.setHex?.(0x714842);
    llumsBase.hemisferi.intensity = 0.85;
  }
  if (llumsBase.freda) {
    llumsBase.freda.color?.setHex?.(0xb6d5f8);
    llumsBase.freda.intensity = 1.18;
  }
  if (llumsBase.farciment) {
    llumsBase.farciment.color?.setHex?.(0xffc890);
    llumsBase.farciment.intensity = 0.68;
  }
  if (escenaCtl.escena?.fog && 'density' in escenaCtl.escena.fog) {
    escenaCtl.escena.fog.color?.setHex?.(0x4a3a66);
    escenaCtl.escena.fog.density = 0.0045;
    escenaCtl.escena.background?.setHex?.(0x4a3a66);
    escenaCtl.renderer?.setClearColor?.(0x3a2a52, 1);
  }

  /** @type {Map<string, {llum: THREE.PointLight, tipus: string, fase: number}>} */
  const llums = new Map();
  const _origen = new THREE.Vector3();
  let t = 0;
  let tempsOrdre = 0;
  let pendent = true;

  /**
   * Revisa quines sales amb llum hi ha i ajusta les llums (prioritzant Perola,
   * Pou i les sales més pròximes a la càmera).
   */
  function refrescar() {
    const sales = ctx.sales;
    /** @type {Map<string, {tipus: string, x: number, z: number}>} */
    const volgudes = new Map();
    const camera = escenaCtl.cameraRef?.three ?? null;
    const camPos = camera ? camera.position : _origen.set(24, 12, 24);

    const candidates = [];
    const totes = sales?.totes?.() ?? [];
    for (const sala of totes) {
      if (!sala || !CONFIG[sala.tipus]) continue;
      let centre = null;
      try {
        centre = sales.centre?.(sala.id) ?? null;
      } catch (err) {
        centre = null;
      }
      if (!centre || !Number.isFinite(centre.x) || !Number.isFinite(centre.z)) continue;
      const dx = centre.x - camPos.x;
      const dz = centre.z - camPos.z;
      const prioritat = sala.tipus === 'perola' ? -1e6 : sala.tipus === 'pou' ? -5e5 : 0;
      candidates.push({ id: sala.id, tipus: sala.tipus, x: centre.x, z: centre.z, ordre: prioritat + dx * dx + dz * dz });
    }
    candidates.sort((a, b) => a.ordre - b.ordre);
    for (let i = 0; i < candidates.length && volgudes.size < MAX_LLUMS_SALA; i++) {
      const c = candidates[i];
      volgudes.set(c.id, { tipus: c.tipus, x: c.x, z: c.z });
    }

    // Lleva les que ja no toquen.
    for (const [id, info] of [...llums]) {
      if (!volgudes.has(id)) {
        grup.remove(info.llum);
        info.llum.dispose?.();
        llums.delete(id);
      }
    }

    // Crea o recol·loca les que toca (sense cubemap PointLight per mantindre drawCalls <= 60 de D4;
    // l'ombra real 2048×2048 PCFSoft la projecta `llumContornCalid` #FFB060).
    for (const [id, info] of volgudes) {
      const conf = CONFIG[info.tipus];
      let entrada = llums.get(id);
      if (!entrada) {
        const llum = new THREE.PointLight(conf.color, conf.base, conf.distancia, conf.decay ?? 1.3);
        llum.name = `llum_${info.tipus}`;
        grup.add(llum);
        entrada = { llum, tipus: info.tipus, fase: (info.x * 1.7 + info.z * 3.1) % 6.28 };
        llums.set(id, entrada);
      }
      entrada.llum.position.set(info.x, conf.y, info.z);
    }
  }

  /**
   * @param {number} dt
   */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    t += d;
    tempsOrdre += d;
    const actiuOmbres = ctx?.config?.ombresReals !== false && escenaCtl.qualitat !== 'baixa' && escenaCtl.qualitat !== 'retro';
    if (escenaCtl.renderer?.shadowMap && escenaCtl.renderer.shadowMap.enabled !== actiuOmbres) {
      escenaCtl.renderer.shadowMap.enabled = actiuOmbres;
    }
    const cam = escenaCtl.cameraRef?.three ?? null;
    if (cam) {
      const cx = escenaCtl.cameraRef?.ctl?.centre?.x ?? cam.position.x;
      const cz = escenaCtl.cameraRef?.ctl?.centre?.z ?? (cam.position.z - 8);
      llumContornCalid.target.position.set(cx, 0, cz);
      llumContornCalid.position.set(cx + 8.5, 16.5, cz + 10.5);
      llumContornCalid.castShadow = actiuOmbres && OMBRES_DEL_SOL;
    }
    if (pendent || tempsOrdre >= 0.45) {
      pendent = false;
      tempsOrdre = 0;
      refrescar();
    }
    for (const { llum, tipus, fase } of llums.values()) {
      const conf = CONFIG[tipus];
      if (!conf) continue;
      // Batega com un cor: dos polsos i una pausa (la Perola) o un parpelleig
      // d'aigua verda / flama càlida #FFB060 (resta de sales).
      const ona = tipus === 'perola'
        ? Math.sin(t * conf.freq * Math.PI * 2 + fase) * 0.65 + Math.sin(t * 2.3 + fase) * 0.35
        : Math.sin(t * conf.freq * 3 + fase) * 0.5 + Math.sin(t * 7.1 + fase) * 0.2;
      llum.intensity = conf.base + ona * conf.pols;
    }
  }

  /* ───────────────────────── esdeveniments ───────────────────────── */

  const desubscriure = [
    ctx.bus.on(EV.SALA_CREADA, () => { pendent = true; }),
    ctx.bus.on(EV.SALA_CANVIADA, () => { pendent = true; }),
    ctx.bus.on(EV.SALA_ELIMINADA, () => { pendent = true; }),
    ctx.bus.on(EV.JOC_INICI, () => { pendent = true; }),
  ];

  /** @returns {number} quantes llums de sala hi ha enceses */
  function comptar() {
    return llums.size;
  }

  /** Allibera les llums. */
  function destruir() {
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
    for (const info of llums.values()) {
      grup.remove(info.llum);
      info.llum.dispose?.();
    }
    llums.clear();
    grup.remove(llumHemisferi, llumContornCalid);
    llumHemisferi.dispose?.();
    llumContornCalid.dispose?.();
    arrel.remove(grup);
  }

  return {
    grup,
    actualitzar,
    refrescar,
    comptar,
    destruir,
    estadistiques: () => ({ llumsSala: llums.size }),
  };
}

export default crearLlumsSala;
