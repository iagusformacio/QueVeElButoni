/**
 * sincronitzador.js — Un visual per entitat, i que vaja suau.
 * ----------------------------------------------------------
 * El motor no decidix res de les criatures: només mira el que diu la ELENA i
 * ho dibuixa. Per a cada entitat es demana a l'ART el seu model
 * (`art.crearVisual(tipus, {variant, bandol})`); si l'ART encara no hi és (o
 * peta), es posa una càpsula del color del bàndol i es reintenta cada 1,5 s.
 *
 * Detalls que es noten jugant:
 *   · La simulació va a 20 Hz; el dibuix a 60. Posició, gir i escala
 *     s'interpolen amb factor exponencial (independent dels fps) i el gir
 *     agafa sempre el camí més curt, perquè no hi haja «girs bojos».
 *   · Si una entitat salta més de 2,5 unitats (teleport, eixida pel Pou) es
 *     col·loca de colp: interpolar-ho quedaria ridícul.
 *   · `ENTITAT_FERIDA` fa parpellejar el model (`visual.flash(color)`).
 *   · Les entitats amb `enMa` pengen de la Mà (`ma.puntPenjat`), apilades.
 */

import * as THREE from 'three';
import { EV, COLOR_BANDOL, CATEGORIA, ITEM } from '../nucli/contracte.js';

const RETRET_ART = 1.5;
const SUAVITZAT_POSICIO = 16;
const SUAVITZAT_GIR = 12;
const SUAVITZAT_ESCALA = 10;
const SALT_MAXIM = 2.5;
const COLOR_FERIDA = 0xff4d3d;
const COLOR_ESTABORNIDA = 0xffe066;

/**
 * Fusiona geometries desplaçades en una de sola (sense complements: el motor
 * només pot importar `three`). Servix perquè el suplent d'una criatura siga
 * **una sola malla** i no dos: cos i cap són una crida, no dos.
 * @param {Array<{geometria: object, desplaçament: number}>} parts
 * @returns {object} geometria fusionada
 */
function fusionar(parts) {
  const posicions = [];
  const normals = [];
  for (const part of parts) {
    const g = part.geometria.index ? part.geometria.toNonIndexed() : part.geometria;
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      posicions.push(p.getX(i), p.getY(i) + (part.desplaçament ?? 0), p.getZ(i));
      if (n) normals.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    if (g !== part.geometria) g.dispose();
    part.geometria.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicions, 3));
  if (normals.length === posicions.length) {
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  } else {
    geo.computeVertexNormals();
  }
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Càpsula de color per bàndol: el suplent mentre l'ART no arriba.
 * @param {object} ent
 * @returns {object} Visual mínim compatible amb el contracte
 */
function crearVisualSuplent(ent) {
  const color = COLOR_BANDOL[ent?.bandol ?? 0] ?? 0xff00ff;
  const material = new THREE.MeshLambertMaterial({ color, flatShading: true });
  // Cos i cap en una sola geometria: 1 draw call per criatura, no 2. Amb 65
  // criatures això són 65 crides menys (287 → 222 en la prova d'estrés).
  const geometria = fusionar([
    { geometria: new THREE.CapsuleGeometry(0.2, 0.3, 4, 8), desplaçament: 0.36 },
    { geometria: new THREE.SphereGeometry(0.15, 8, 6), desplaçament: 0.74 },
  ]);
  const cos = new THREE.Mesh(geometria, material);
  const grup = new THREE.Group();
  grup.add(cos);
  grup.name = `suplent_${ent?.tipus ?? 'x'}`;

  let flash = 0;
  const colorBase = new THREE.Color(color);
  const colorFlash = new THREE.Color(0xffffff);

  return {
    objecte: grup,
    alcada: 0.9,
    radi: 0.3,
    actualitzar(dt, e) {
      // Balanceig xicotet mentre camina (molt de 1999). Ara la malla és tota la
      // criatura, així que el botet va damunt del grup i no damunt del cos.
      const camina = e && (e.anim === 'caminar' || e.anim === 'correr' || e.anim === 'fugir');
      cos.position.y = camina ? Math.abs(Math.sin(performance.now() * 0.009)) * 0.06 : 0;
      if (flash > 0) {
        flash = Math.max(0, flash - dt * 3);
        material.color.copy(colorBase).lerp(colorFlash, flash);
      }
    },
    flash(c = COLOR_FERIDA) {
      flash = 1;
      colorFlash.set(c);
    },
    destruir() {
      cos.geometry?.dispose?.();
      material.dispose?.();
    },
  };
}

/**
 * Crea el sincronitzador d'entitats.
 * @param {object} ctx context del contracte
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @param {() => (object|null)} [opcions.obtenirMa] la Mà, per als penjats
 * @returns {object} sincronitzador
 */
export function crearSincronitzador(ctx, { escenaCtl, obtenirMa = () => null }) {
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;

  /** @type {Map<string, object>} id → visual amb estat suavitzat */
  const visuals = new Map();
  let reintentArt = 0;
  const _penjat = new THREE.Vector3();

  /**
   * Crea el visual d'una entitat (si no en té).
   * @param {object|null} ent
   * @returns {object|null}
   */
  function crear(ent) {
    if (!ent || !ent.id || visuals.has(ent.id)) return visuals.get(ent?.id) ?? null;

    const art = ctx.serveis?.obtenir?.('art') ?? null;
    let vis = null;
    let deArt = false;
    if (art && typeof art.crearVisual === 'function') {
      try {
        vis = art.crearVisual(ent.tipus, { variant: ent.variant, bandol: ent.bandol }) ?? null;
        deArt = !!vis;
      } catch (err) {
        vis = null;
        deArt = false;
      }
    }
    if (!vis || !vis.objecte) {
      vis = crearVisualSuplent(ent);
      deArt = false;
    }

    const objecte = vis.objecte;
    objecte.position.set(ent.x ?? 0, ent.y ?? 0, ent.z ?? 0);
    objecte.rotation.y = ent.rot ?? 0;
    objecte.visible = ent.visible !== false;
    arrel.add(objecte);
    // D2: marcat perquè F3 sàpia que estos draw calls són de les entitats. El
    // `name` de l'ART es respecta: només se'n posa un si encara no en té (els
    // suplents ja porten `suplent_<tipus>`), i la jerarquia no es toca.
    objecte.userData = objecte.userData ?? {};
    objecte.userData.modul = 'entitats';
    if (!objecte.name) objecte.name = `entitat_${ent?.tipus ?? 'x'}_${ent?.id ?? '?'}`;

    const alcadaBase = vis.alcada ?? 0.9;
    const radiBase = vis.radi ?? 0.3;
    const factorInicial = factorVisualEntitat(ent, alcadaBase);
    objecte.scale.setScalar((ent.escala ?? 1) * factorInicial);
    objecte.traverse?.((m) => {
      if (!m.isMesh) return;
      const esContorn = m.name === 'contorn_c17';
      m.castShadow = !esContorn;
      m.receiveShadow = !esContorn;
    });
    const mallaContorn = objecte.getObjectByName?.('contorn_c17') ?? null;
    if (mallaContorn) mallaContorn.visible = true;

    const registre = {
      objecte,
      alcadaBase,
      radiBase,
      alcada: alcadaBase * factorInicial,
      radi: radiBase * Math.min(2.6, Math.max(1, factorInicial * 0.58)),
      actualitzar: vis.actualitzar ?? null,
      flash: vis.flash ?? null,
      destruir: vis.destruir ?? null,
      deArt,
      // Estat suavitzat (el que es dibuixa).
      x: ent.x ?? 0,
      y: ent.y ?? 0,
      z: ent.z ?? 0,
      rot: ent.rot ?? 0,
      escala: ent.escala ?? 1,
      visible: true,
    };
    visuals.set(ent.id, registre);
    return registre;
  }

  /**
   * V-02c (R8.5): calibrat per a la càmera DK2 de V-01 (13 caselles d'ample)
   * perquè un Butoni ocupe exactament ~48–55 px d'alt (dins de la forquilla
   * 40–60 px) amb jerarquia clara respecte a la Perola i als cabdills.
   */
  function factorVisualEntitat(ent, alcadaBase) {
    const cat = ent?.categoria;
    if (cat === CATEGORIA.ITEM) return 1.35;
    if (cat !== CATEGORIA.MONSTRE && cat !== CATEGORIA.HEROI) return 1;
    const h = Math.max(0.32, Number.isFinite(alcadaBase) ? alcadaBase : 0.9);
    const alcadaObjectiu = 0.50 + h * 0.68;
    const factorBase = Math.max(1.05, Math.min(2.15, alcadaObjectiu / h));
    const camPos = escenaCtl.cameraRef?.three?.position ?? null;
    let dist = 13;
    if (camPos && Number.isFinite(ent?.x) && Number.isFinite(ent?.z)) {
      dist = Math.hypot(camPos.x - ent.x, camPos.y, camPos.z - ent.z) * 0.72;
    }
    const compensacioZoom = 1 + Math.max(0, Math.min(0.45, (dist - 16) * 0.04));
    return factorBase * compensacioZoom;
  }

  /* ───────── R13.1 · D4-A · pressupost d'ombres de les criatures ─────────
   * Amb 65 criatures hi havia **138 malles amb `castShadow`** i 3 llums amb
   * ombra: cada mapa d'ombra torna a dibuixar-les totes, i això és el que feia
   * pujar les draw calls de 161 malles a 350–670. Ací decidim que només les
   * `OMBRES_PRESSUPOST` entitats més pròximes a la càmera projecten ombra; la
   * resta es queden amb l'ombra de contacte d'`ombres.js` (R-12), que no costa
   * cap passada. La imatge no canvia de manera perceptible: una criatura lluny
   * ja no es distingix de la seua ombra projectada a eixa distància.
   */
  const OMBRES_PRESSUPOST = Number.isFinite(ctx?.config?.ombresCriatures)
    ? Math.max(0, Math.round(ctx.config.ombresCriatures)) : 12;
  const OMBRES_REFRESC = 0.5; // segons: prou perquè no es veja el canvi
  let tOmbres = 0;
  let visualsVistos = -1; // si apareix o desapareix una criatura, es repartix de seguida

  /** Repartix el pressupost d'ombres entre les entitats més pròximes. */
  function repartirOmbres() {
    const camPos = escenaCtl.cameraRef?.three?.position ?? null;
    if (!camPos || !visuals.size) return;
    const ordenats = [];
    for (const vis of visuals.values()) {
      const o = vis?.objecte;
      if (!o) continue;
      const dx = (o.position?.x ?? 0) - camPos.x;
      const dz = (o.position?.z ?? 0) - camPos.z;
      ordenats.push({ o, d: dx * dx + dz * dz });
    }
    ordenats.sort((a, b) => a.d - b.d);
    for (let i = 0; i < ordenats.length; i++) {
      const projecta = i < OMBRES_PRESSUPOST;
      const o = ordenats[i].o;
      if (o.userData?._ombra === projecta) continue; // ja està així: no es recorre
      o.userData = o.userData ?? {};
      o.userData._ombra = projecta;
      o.traverse?.((m) => {
        if (!m.isMesh) return;
        const esContorn = m.name === 'contorn_c17' || m.name === 'contornSilueta';
        m.castShadow = projecta && !esContorn;
      });
    }
  }

  /**
   * Destruïx el visual d'una entitat.
   * @param {string} id
   */
  function eliminar(id) {
    const vis = visuals.get(id);
    if (!vis) return;
    arrel.remove(vis.objecte);
    vis.destruir?.();
    visuals.delete(id);
  }

  /**
   * @param {string} id
   * @returns {object|null} el visual registrat (per a `entrada.js` i la UI)
   */
  function visualDe(id) {
    return visuals.get(id) ?? null;
  }

  /* ───────────────────────── esdeveniments ───────────────────────── */

  const desubscriure = [
    ctx.bus.on(EV.ENTITAT_CREADA, ({ id } = {}) => crear(ctx.entitats?.get?.(id) ?? null)),
    ctx.bus.on(EV.ENTITAT_ELIMINADA, ({ id } = {}) => eliminar(id)),
    ctx.bus.on(EV.ENTITAT_FERIDA, ({ id, dany } = {}) => {
      const vis = visuals.get(id);
      if (!vis) return;
      if (vis.flash) vis.flash(COLOR_FERIDA);
      else vis.objecte.traverse?.((o) => {
        if (o.isMesh && o.material?.emissive) o.material.emissive.setHex(COLOR_FERIDA);
      });
      void dany;
    }),
    ctx.bus.on(EV.ENTITAT_ESTABORNIDA, ({ id } = {}) => {
      const vis = visuals.get(id);
      if (vis?.flash) vis.flash(COLOR_ESTABORNIDA);
    }),
    ctx.bus.on(EV.ENTITAT_NIVELL, ({ id } = {}) => {
      // Un colp de llum blanca en pujar de nivell: s'entén sense text.
      const vis = visuals.get(id);
      vis?.flash?.(0x9fd8ff);
    }),
    ctx.bus.on(EV.JOC_INICI, () => {
      buidar();
      sincronitzarTotes();
    }),
  ];

  /** Crea els visuals de totes les entitats que ja existien. */
  function sincronitzarTotes() {
    for (const ent of ctx.entitats?.totes?.() ?? []) crear(ent);
  }

  /** @private */
  function buidar() {
    for (const id of [...visuals.keys()]) eliminar(id);
  }

  /**
   * Si l'ART apareix després del motor, canvia els suplents pels models bons.
   * @private
   */
  function provarArt() {
    const art = ctx.serveis?.obtenir?.('art') ?? null;
    if (!art || typeof art.crearVisual !== 'function') return;
    let canviats = 0;
    for (const [id, vis] of [...visuals]) {
      if (vis.deArt) continue;
      const ent = ctx.entitats?.get?.(id) ?? null;
      if (!ent) continue;
      eliminar(id);
      crear(ent);
      canviats++;
    }
    if (canviats && typeof ctx.log === 'function') {
      ctx.log('motor', `ART disponible: ${canviats} visual(s) actualitzats`);
    }
  }

  /**
   * Copia l'estat de les entitats als visuals, suaument.
   * @param {number} dt
   */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    // R13.1 · D4-A: el pressupost d'ombres es repartix mig segon sí, mig segon no.
    tOmbres += d;
    if (tOmbres >= OMBRES_REFRESC || visuals.size !== visualsVistos) {
      tOmbres = 0;
      visualsVistos = visuals.size;
      repartirOmbres();
    }
    reintentArt += d;
    if (reintentArt >= RETRET_ART) {
      reintentArt = 0;
      provarArt();
    }

    const llista = ctx.entitats?.totes?.() ?? [];
    const mapa = ctx.mapa;
    const ma = obtenirMa();
    const enMa = Array.isArray(ctx.estat?.jugador?.ma) ? ctx.estat.jugador.ma : [];

    const kPos = 1 - Math.exp(-SUAVITZAT_POSICIO * d);
    const kGir = 1 - Math.exp(-SUAVITZAT_GIR * d);
    const kEsc = 1 - Math.exp(-SUAVITZAT_ESCALA * d);

    for (const ent of llista) {
      const vis = visuals.get(ent.id) ?? crear(ent);
      if (!vis) continue;
      const o = vis.objecte;

      const tx = ent.x ?? vis.x;
      // Quan dorm damunt del matalàs del Cau (y ≈ 0.23), l'alcem perquè no s'enfonse dins del llit.
      const ty = (ent.y ?? 0) + (!ent.enMa && ent.anim === 'dormir' ? 0.23 : 0);
      const tz = ent.z ?? vis.z;

      // Salts grans (teleport, eixida del Pou): de colp, no interpolats.
      if (Math.hypot(tx - vis.x, tz - vis.z) > SALT_MAXIM) {
        vis.x = tx;
        vis.y = ty;
        vis.z = tz;
      } else {
        vis.x += (tx - vis.x) * kPos;
        vis.y += (ty - vis.y) * kPos;
        vis.z += (tz - vis.z) * kPos;
      }

      // Gir pel camí més curt.
      let diferencia = (ent.rot ?? 0) - vis.rot;
      diferencia = Math.atan2(Math.sin(diferencia), Math.cos(diferencia));
      vis.rot += diferencia * kGir;
      vis.escala += ((ent.escala ?? 1) - vis.escala) * kEsc;

      // Visibilitat: el que decidix la jugabilitat i el que està revelat.
      let visible = ent.visible !== false;
      // M-04/B14: una pila robada es veu sempre, tant amb la marca booleana
      // antiga com amb el comptador de proveniència de Peníscola.
      const pilaRobada = ent.tipus === ITEM.CARAMELS
        && (ent.dades?.robada === true || Number(ent.dades?.robats) > 0)
        && (ent.dades?.quantitat ?? 0) > 0;
      if (visible && !ent.enMa && !pilaRobada && mapa && typeof mapa.revelat === 'function') {
        visible = !!mapa.revelat(Math.floor(vis.x), Math.floor(vis.z));
      }

      const factorVis = factorVisualEntitat(ent, vis.alcadaBase);
      const escalaMon = vis.escala * factorVis;
      vis.alcada = vis.alcadaBase * escalaMon;
      vis.radi = vis.radiBase * Math.min(2.8, Math.max(1, escalaMon * 0.58));

      if (ent.enMa) {
        const index = Math.max(0, enMa.indexOf(ent.id));
        const destí = ma?.puntPenjat?.(index, _penjat) ?? null;
        const escalaMa = Math.max(0.45, (ent.escala ?? 1) * Math.min(2.1, factorVis * 0.42));
        if (destí) {
          o.position.copy(destí);
          o.rotation.y = (ent.rot ?? 0) + Math.sin(performance.now() * 0.002 + index) * 0.14;
          o.scale.setScalar(escalaMa);
          // L'animació de penjat la decidix la jugabilitat (`ent.anim`).
        } else {
          o.position.set(vis.x, vis.y, vis.z);
          o.scale.setScalar(escalaMon);
        }
      } else {
        o.position.set(vis.x, vis.y, vis.z);
        o.rotation.y = vis.rot;
        o.scale.setScalar(escalaMon);
      }

      o.visible = visible;
      vis.visible = visible;
      vis.actualitzar?.(d, ent);
    }

    // Entitats eliminades per la jugabilitat sense esdeveniment (defensiu).
    if (visuals.size > llista.length + 4) {
      const vius = new Set(llista.map((e) => e.id));
      for (const id of [...visuals.keys()]) if (!vius.has(id)) eliminar(id);
    }
  }

  /** @returns {number} quants visuals hi ha */
  function comptar() {
    return visuals.size;
  }

  /** Allibera tot. */
  function destruir() {
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
    buidar();
  }

  // Crea els visuals de les entitats que ja existien abans del motor.
  sincronitzarTotes();

  /**
   * R13.1 · D4-A · dades del pressupost d'ombres, per a la prova.
   * @returns {{visuals: number, pressupost: number, projecten: number, marcats: number}}
   */
  function estadistiquesOmbres() {
    let projecten = 0;
    let marcats = 0;
    for (const vis of visuals.values()) {
      const o = vis?.objecte;
      if (o?.userData?._ombra !== undefined) marcats += 1;
      if (o?.userData?._ombra === true) projecten += 1;
    }
    return { visuals: visuals.size, pressupost: OMBRES_PRESSUPOST, projecten, marcats };
  }

  return {
    estadistiquesOmbres,
    actualitzar,
    crear,
    eliminar,
    visualDe,
    comptar,
    sincronitzarTotes,
    provarArt,
    destruir,
    get visuals() {
      return visuals;
    },
  };
}

export default crearSincronitzador;
