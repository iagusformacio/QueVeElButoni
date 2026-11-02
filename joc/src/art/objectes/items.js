/**
 * Objectes visuals de categoria ITEM i embolcall comú d'objectes (joc/src/art/objectes/items.js · C8):
 * Siluetes, escales i paletes d'alt contrast pensades perquè es distingisquen de lluny (15–25 m):
 * - pila_caramels (ITEM.CARAMELS): piràmide daurada de caramels embolicats amb gema coronada giratòria.
 * - bunyol (ITEM.BUNYOL): blonda blanca d'alt contrast amb bunyols de carabassa ensucrats i baf calentet.
 * - planol (ITEM.PLANOL): caixó d'enginyeria amb pergamí blau cobalt, asta de taller i cresta flotant
 *   que distingeix plànol de trampa (engranatge taronja) i plànol de porta (portalada cian).
 * - paella_bruta (ITEM.PAELLA): paellera ampla de ferro amb arròs groc llampant, xoriço, cullera clavada i baf verd tòxic.
 */
import * as THREE from 'three';
import { ANIM, ITEM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { PALETA, obtenirMaterialMoble, obtenirMaterialFlash } from '../materials.js';
import { prepararPeca, fusionarGeometries } from '../esquelet.js';

const cacheGeometries = new Map();

export function obtindreGeomCached(clau, constructorFn) {
  if (!cacheGeometries.has(clau)) {
    const geom = constructorFn();
    cacheGeometries.set(clau, geom);
  }
  return cacheGeometries.get(clau);
}

export function alliberarCacheObjectesItems() {
  for (const g of cacheGeometries.values()) g.dispose();
  cacheGeometries.clear();
}

export function normalitzarTerra(geom, yMinObjectiu = 0) {
  geom.computeBoundingBox();
  if (geom.boundingBox) {
    const dy = yMinObjectiu - geom.boundingBox.min.y;
    if (Math.abs(dy) > 1e-4) {
      geom.translate(0, dy, 0);
      geom.computeBoundingBox();
    }
  }
  return geom;
}

/**
 * Crea la interfície Visual estàndard del contracte per a un objecte amb animació i flash().
 */
export function crearVisualObjecte({ tipus, arrel, alcada, radi, animar }) {
  arrel.name = tipus;
  const malles = [];
  arrel.traverse((n) => {
    if (n.isMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
      malles.push({ mesh: n, matOriginal: n.material });
    }
  });

  let temps = (tipus.length * 0.37) % 3.14;
  let flashRestant = 0;

  return {
    objecte: arrel,
    alcada,
    radi,
    actualitzar(dt, entitat) {
      const pas = Math.min(Math.max(dt || 0, 0), 0.1);
      temps += pas;
      if (flashRestant > 0) {
        flashRestant -= pas;
        if (flashRestant <= 0) {
          for (const m of malles) m.mesh.material = m.matOriginal;
        }
      }
      if (animar) animar(temps, pas, entitat, arrel);
    },
    flash(color = 0xffffff) {
      const matFlash = obtenirMaterialFlash(color);
      for (const m of malles) m.mesh.material = matFlash;
      flashRestant = 0.14;
    },
    destruir() {
      for (const m of malles) m.mesh.material = m.matOriginal;
      if (arrel.parent) arrel.parent.remove(arrel);
    },
  };
}

// ── 1. PILA DE CARAMELS (piràmide daurada brillant ▲ amb caramels gegants) ───

function construirGeomPilaCaramels() {
  const p = [];
  const af = (g) => p.push(g);

  // Halo màgic arran de terra + safata d'or suau (18 segments) + muntanya daurada de caramels
  af(prepararPeca(new THREE.TorusGeometry(0.39, 0.022, 8, 18), PALETA.or, CELDA_ATLES.LLUM_MAGICA, {
    rot: [Math.PI / 2, 0, 0], pos: [0, 0.016, 0], ombraBaix: 0,
  }));
  af(prepararPeca(new THREE.CylinderGeometry(0.31, 0.37, 0.075, 18), PALETA.or, CELDA_ATLES.METALL, {
    pos: [0, 0.038, 0], ombraBaix: 0.18,
  }));
  af(prepararPeca(new THREE.ConeGeometry(0.30, 0.32, 16), PALETA.caramel_groc, CELDA_ATLES.LLUM_MAGICA, {
    pos: [0, 0.21, 0], soroll: 0.015, ombraBaix: 0.06,
  }));

  // Caramels esfèrics grossos de PALETA amb llacets de paper als extrems
  const caramels = [
    [-0.17, 0.13, 0.14, PALETA.caramel_roig, 0.4],
    [0.18, 0.14, 0.12, PALETA.caramel_groc, -0.5],
    [0.03, 0.15, -0.19, PALETA.caramel_verd, 1.1],
    [-0.15, 0.17, -0.13, PALETA.foc, -0.9],
    [0.11, 0.25, -0.04, PALETA.caramel_blau, 0.7],
    [-0.04, 0.26, 0.09, PALETA.caramel_rosa, -0.3],
  ];
  for (const [cx, cy, cz, col, ry] of caramels) {
    af(prepararPeca(new THREE.SphereGeometry(0.074, 10, 8), col, CELDA_ATLES.LLUM_MAGICA, {
      escala: [1.15, 0.85, 1], rot: [0, ry, 0], pos: [cx, cy, cz], ombraBaix: 0,
    }));
    for (const s of [-1, 1]) {
      af(prepararPeca(new THREE.ConeGeometry(0.042, 0.06, 6), PALETA.paper, CELDA_ATLES.OS, {
        rot: [0, ry, s * (Math.PI / 2)],
        pos: [cx + Math.cos(ry) * s * 0.088, cy, cz - Math.sin(ry) * s * 0.088],
      }));
    }
  }
  return normalitzarTerra(fusionarGeometries(p), 0);
}

function construirGeomCoronaCaramel() {
  const p = [
    prepararPeca(new THREE.OctahedronGeometry(0.095, 1), PALETA.magia, CELDA_ATLES.LLUM_MAGICA, {
      escala: [1, 1.25, 1], ombraBaix: 0,
    }),
  ];
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.ConeGeometry(0.05, 0.075, 6), PALETA.paper, CELDA_ATLES.ULL_GROC, {
      rot: [0, 0, s * (Math.PI / 2)], pos: [s * 0.11, 0, 0], ombraBaix: 0,
    }));
  }
  return fusionarGeometries(p);
}

// ── 2. BUNYOL DE CARABASSA (blonda blanca d'alt contrast ◎ + bunyols + baf) ─

function construirGeomBunyol() {
  const p = [];
  const af = (g) => p.push(g);

  af(prepararPeca(new THREE.CylinderGeometry(0.28, 0.30, 0.028, 16), PALETA.paper, CELDA_ATLES.TELA, {
    pos: [0, 0.014, 0], ombraBaix: 0.08,
  }));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    af(prepararPeca(new THREE.CylinderGeometry(0.056, 0.06, 0.024, 8), PALETA.llum, CELDA_ATLES.OS, {
      pos: [Math.cos(a) * 0.26, 0.015, Math.sin(a) * 0.26], ombraBaix: 0.04,
    }));
  }

  af(prepararPeca(new THREE.TorusGeometry(0.17, 0.085, 10, 18), PALETA.foc, CELDA_ATLES.PALLA, {
    rot: [Math.PI / 2, 0, 0], escala: [1, 1, 0.92], pos: [0, 0.098, 0], soroll: 0.006, ombraBaix: 0.14,
  }));
  af(prepararPeca(new THREE.TorusGeometry(0.12, 0.058, 10, 16), PALETA.foc_palid, CELDA_ATLES.PALLA, {
    rot: [Math.PI / 2 - 0.48, 0.35, 0], pos: [0.03, 0.20, -0.02], ombraBaix: 0.1,
  }));

  // Terronets brillants de sucre blanc pel damunt
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    af(prepararPeca(new THREE.OctahedronGeometry(0.026, 0), 0xffffff, CELDA_ATLES.OS, {
      pos: [Math.cos(a) * 0.16, 0.168, Math.sin(a) * 0.16], ombraBaix: 0,
    }));
  }
  return normalitzarTerra(fusionarGeometries(p), 0);
}

function construirGeomBafCalent() {
  return prepararPeca(new THREE.OctahedronGeometry(0.042, 0), 0xfff8e8, CELDA_ATLES.OS, {
    escala: [1, 1.35, 1], ombraBaix: 0,
  });
}

// ── 3. PLÀNOL D'OBRA (ITEM.PLANOL · caixó + pergamí blau + asta i cresta ▣+⚑)

function construirGeomPlanolBase() {
  const p = [];
  const af = (g) => p.push(g);

  // Caixó robust de taller amb cantoneres de ferro i faixes de la Senyera
  af(prepararPeca(new THREE.BoxGeometry(0.5, 0.22, 0.42), 0x8a5628, CELDA_ATLES.FUSTA, {
    pos: [0, 0.11, 0], ombraBaix: 0.22,
  }));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      af(prepararPeca(new THREE.BoxGeometry(0.055, 0.235, 0.055), 0x495666, CELDA_ATLES.METALL, {
        pos: [sx * 0.235, 0.118, sz * 0.195], ombraBaix: 0.15,
      }));
    }
  }
  // Cinta groga i vermella que envolta el paquet d'enginyeria
  af(prepararPeca(new THREE.BoxGeometry(0.52, 0.232, 0.075), 0xf5c828, CELDA_ATLES.CARAMELS, {
    pos: [0, 0.116, 0], ombraBaix: 0.08,
  }));
  af(prepararPeca(new THREE.BoxGeometry(0.528, 0.236, 0.028), 0xd92626, CELDA_ATLES.TELA, {
    pos: [0, 0.118, 0], ombraBaix: 0.06,
  }));

  // Gran plànol blau cobalt desplegat inclinat cap a la càmera amb corrons d'ivori
  af(prepararPeca(new THREE.BoxGeometry(0.46, 0.028, 0.36), 0x1e6fe8, CELDA_ATLES.LLUM_MAGICA, {
    rot: [0.28, 0, 0], pos: [0, 0.255, 0], ombraBaix: 0,
  }));
  for (const s of [-1, 1]) {
    af(prepararPeca(new THREE.CylinderGeometry(0.048, 0.048, 0.39, 7), 0xf8ebd0, CELDA_ATLES.OS, {
      rot: [Math.PI / 2 + 0.28, 0, 0], pos: [s * 0.23, 0.262, 0], ombraBaix: 0.06,
    }));
  }
  // Retícula tècnica cian lluminosa i segell gran de lacre escarlata
  af(prepararPeca(new THREE.BoxGeometry(0.3, 0.016, 0.022), 0x9cf0ff, CELDA_ATLES.LLUM_MAGICA, {
    rot: [0.28, 0, 0], pos: [0, 0.274, -0.03], ombraBaix: 0,
  }));
  af(prepararPeca(new THREE.BoxGeometry(0.022, 0.016, 0.22), 0x9cf0ff, CELDA_ATLES.LLUM_MAGICA, {
    rot: [0.28, 0, 0], pos: [-0.03, 0.274, 0], ombraBaix: 0,
  }));
  af(prepararPeca(new THREE.CylinderGeometry(0.056, 0.06, 0.026, 7), 0xe62222, CELDA_ATLES.ULL_BRASA, {
    rot: [0.28, 0, 0], pos: [0.11, 0.278, 0.08], ombraBaix: 0,
  }));

  // Asta vertical de llautó amb banderola blava/daurada per a vore el plànol des de l'altra punta del cau
  af(prepararPeca(new THREE.CylinderGeometry(0.018, 0.022, 0.56, 6), 0xe8b93c, CELDA_ATLES.METALL, {
    pos: [-0.2, 0.34, -0.15], ombraBaix: 0.08,
  }));
  af(prepararPeca(new THREE.ConeGeometry(0.09, 0.22, 3), 0x38b6ff, CELDA_ATLES.LLUM_MAGICA, {
    rot: [0, 0, -Math.PI / 2], escala: [1, 1, 0.28], pos: [-0.09, 0.55, -0.15], ombraBaix: 0,
  }));

  return normalitzarTerra(fusionarGeometries(p), 0);
}

function construirGeomCrestaPlanolTrampa() {
  const p = [
    prepararPeca(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 8), 0xff8a24, CELDA_ATLES.ULL_BRASA, {
      rot: [Math.PI / 2, 0, 0], ombraBaix: 0,
    }),
    prepararPeca(new THREE.OctahedronGeometry(0.055, 0), 0xffe45c, CELDA_ATLES.ULL_GROC, { ombraBaix: 0 }),
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    p.push(prepararPeca(new THREE.BoxGeometry(0.036, 0.048, 0.034), 0xffaa33, CELDA_ATLES.ULL_BRASA, {
      rot: [0, 0, a], pos: [Math.cos(a) * 0.108, Math.sin(a) * 0.108, 0], ombraBaix: 0,
    }));
  }
  return fusionarGeometries(p);
}

function construirGeomCrestaPlanolPorta() {
  const p = [
    prepararPeca(new THREE.BoxGeometry(0.036, 0.17, 0.036), 0x52d4ff, CELDA_ATLES.LLUM_MAGICA, { pos: [-0.075, 0, 0], ombraBaix: 0 }),
    prepararPeca(new THREE.BoxGeometry(0.036, 0.17, 0.036), 0x52d4ff, CELDA_ATLES.LLUM_MAGICA, { pos: [0.075, 0, 0], ombraBaix: 0 }),
    prepararPeca(new THREE.TorusGeometry(0.075, 0.022, 4, 7, Math.PI), 0x9ceeff, CELDA_ATLES.LLUM_MAGICA, { pos: [0, 0.082, 0], ombraBaix: 0 }),
    prepararPeca(new THREE.OctahedronGeometry(0.042, 0), 0xffe46b, CELDA_ATLES.ULL_GROC, { pos: [0, 0.01, 0], ombraBaix: 0 }),
  ];
  return fusionarGeometries(p);
}

// ── 4. PAELLA BRUTA DEL GUIRI (paellera ampla + cullera clavada + baf verd) ──

function construirGeomPaellaBruta() {
  const p = [];
  const af = (g) => p.push(g);

  // Paellera gran de ferro negre amb anses roges ben eixints
  af(prepararPeca(new THREE.CylinderGeometry(0.35, 0.29, 0.07, 12), 0x2a2d36, CELDA_ATLES.METALL, {
    pos: [0, 0.035, 0], ombraBaix: 0.22,
  }));
  for (const s of [-1, 1]) {
    af(prepararPeca(new THREE.TorusGeometry(0.072, 0.02, 4, 6, Math.PI), 0xd93226, CELDA_ATLES.METALL, {
      rot: [Math.PI / 2, 0, s * (Math.PI / 2)], pos: [s * 0.34, 0.056, 0], ombraBaix: 0.08,
    }));
  }
  // Arròs groc llampant pastós amb xoriço roig i pèsols verds gegants
  af(prepararPeca(new THREE.CylinderGeometry(0.315, 0.29, 0.036, 11), 0xf4cc28, CELDA_ATLES.PALLA, {
    pos: [0, 0.068, 0], ombraBaix: 0.04,
  }));
  for (const [xx, zz] of [[-0.12, 0.09], [0.13, 0.07], [-0.03, -0.14], [0.09, -0.04]]) {
    af(prepararPeca(new THREE.CylinderGeometry(0.056, 0.056, 0.026, 7), 0xf02c1d, CELDA_ATLES.SOCARRAT, {
      pos: [xx, 0.092, zz],
    }));
  }
  for (const [gx, gz] of [[-0.17, -0.07], [0.03, 0.17], [0.18, -0.1], [-0.02, 0.02]]) {
    af(prepararPeca(new THREE.IcosahedronGeometry(0.034, 0), 0x58ff38, CELDA_ATLES.LLUM_MAGICA, {
      pos: [gx, 0.098, gz], ombraBaix: 0,
    }));
  }
  // Cullera de fusta clavada dreta al mig de l'arròs (sacrilegi valencià identificable de lluny!)
  af(prepararPeca(new THREE.CylinderGeometry(0.018, 0.022, 0.34, 6), 0xc98a4b, CELDA_ATLES.FUSTA, {
    rot: [0.22, 0, -0.32], pos: [0.06, 0.22, -0.03], ombraBaix: 0.08,
  }));
  af(prepararPeca(new THREE.SphereGeometry(0.048, 6, 5), 0xb87638, CELDA_ATLES.FUSTA, {
    escala: [0.85, 1.25, 0.42], rot: [0.22, 0, -0.32], pos: [0.01, 0.09, -0.01],
  }));
  return normalitzarTerra(fusionarGeometries(p), 0);
}

function construirGeomBafPudent() {
  return prepararPeca(new THREE.IcosahedronGeometry(0.068, 0), 0x84ff2e, CELDA_ATLES.LLUM_MAGICA, { ombraBaix: 0 });
}

// ── CONSTRUCTOR PRINCIPAL DELS 4 ITEMS DE L4 ─────────────────────────────────

export function crearItemVisual(tipus, opcions = {}) {
  const mat = obtenirMaterialMoble();
  const arrel = new THREE.Group();

  if (tipus === ITEM.CARAMELS) {
    const malla = new THREE.Mesh(obtindreGeomCached('item_pila', construirGeomPilaCaramels), mat);
    const corona = new THREE.Mesh(obtindreGeomCached('item_pila_corona', construirGeomCoronaCaramel), mat);
    corona.position.set(0, 0.39, 0);
    arrel.add(malla, corona);
    const qInicial = opcions?.quantitat ?? 10;
    const escBase = Math.min(1.36, Math.max(0.84, 0.82 + Math.sqrt(Math.max(1, qInicial)) * 0.065));
    arrel.scale.setScalar(escBase);
    return crearVisualObjecte({
      tipus,
      arrel,
      alcada: 0.48,
      radi: 0.36,
      animar(t, _dt, ent) {
        const q = ent?.dades?.quantitat;
        const esc = q !== undefined
          ? Math.min(1.4, Math.max(0.8, 0.8 + Math.sqrt(Math.max(1, q)) * 0.065))
          : escBase;
        const batec = 1 + Math.sin(t * 3.4) * 0.035;
        arrel.scale.set(esc * batec, esc * (2 - batec), esc * batec);
        corona.rotation.y = t * 2.1;
        corona.position.y = 0.39 + Math.sin(t * 4.2) * 0.03;
      },
    });
  }

  if (tipus === ITEM.BUNYOL) {
    const malla = new THREE.Mesh(obtindreGeomCached('item_bunyol', construirGeomBunyol), mat);
    arrel.add(malla);
    const geomBaf = obtindreGeomCached('item_bunyol_baf', construirGeomBafCalent);
    const bafs = [];
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(geomBaf, mat);
      b.position.set((i - 0.5) * 0.08, 0.28 + i * 0.07, 0);
      arrel.add(b);
      bafs.push(b);
    }
    return crearVisualObjecte({
      tipus,
      arrel,
      alcada: 0.38,
      radi: 0.3,
      animar(t) {
        malla.rotation.y = t * 0.55;
        const s = 1 + Math.sin(t * 3.8) * 0.035;
        malla.scale.set(s, 1 / Math.sqrt(s), s);
        for (let i = 0; i < bafs.length; i++) {
          const fase = (t * 0.7 + i * 0.5) % 1;
          bafs[i].position.set(
            Math.sin(t * 2.4 + i * 3.1) * 0.05,
            0.22 + fase * 0.2,
            Math.cos(t * 2.4 + i * 3.1) * 0.05
          );
          bafs[i].scale.setScalar(Math.sin(fase * Math.PI) * 0.95 + 0.18);
        }
      },
    });
  }

  if (tipus === ITEM.PLANOL) {
    const malla = new THREE.Mesh(obtindreGeomCached('item_planol', construirGeomPlanolBase), mat);
    const crestaTrampa = new THREE.Mesh(obtindreGeomCached('item_planol_trampa', construirGeomCrestaPlanolTrampa), mat);
    const crestaPorta = new THREE.Mesh(obtindreGeomCached('item_planol_porta', construirGeomCrestaPlanolPorta), mat);
    const esPortaInicial = opcions?.categoria === 'porta';
    crestaTrampa.name = 'cresta_planol_trampa';
    crestaPorta.name = 'cresta_planol_porta';
    crestaTrampa.position.set(0.05, 0.48, 0.02);
    crestaPorta.position.set(0.05, 0.48, 0.02);
    crestaTrampa.visible = !esPortaInicial;
    crestaPorta.visible = esPortaInicial;
    arrel.add(malla, crestaTrampa, crestaPorta);
    return crearVisualObjecte({
      tipus,
      arrel,
      alcada: 0.62,
      radi: 0.34,
      animar(t, _dt, ent) {
        const esPorta = (ent?.dades?.categoria ?? opcions?.categoria) === 'porta';
        crestaTrampa.visible = !esPorta;
        crestaPorta.visible = esPorta;
        const bot = Math.abs(Math.sin(t * 2.6)) * 0.03;
        malla.position.y = bot;
        malla.rotation.y = Math.sin(t * 1.3) * 0.14;
        const activa = esPorta ? crestaPorta : crestaTrampa;
        activa.position.y = 0.48 + Math.sin(t * 3.6) * 0.04;
        activa.rotation.y = t * 2.2;
      },
    });
  }

  // ITEM.PAELLA (paella_bruta amb cullera clavada i núvols grans de baf verd pudent!)
  const base = new THREE.Mesh(obtindreGeomCached('item_paella', construirGeomPaellaBruta), mat);
  arrel.add(base);
  const bafs = [];
  const geomBaf = obtindreGeomCached('item_paella_baf', construirGeomBafPudent);
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(geomBaf, mat);
    m.position.set((i - 1) * 0.11, 0.2 + i * 0.09, 0);
    arrel.add(m);
    bafs.push(m);
  }
  return crearVisualObjecte({
    tipus,
    arrel,
    alcada: 0.52,
    radi: 0.38,
    animar(t, _dt, ent) {
      for (let i = 0; i < bafs.length; i++) {
        const fase = (t * 0.85 + i / 3) % 1;
        const a = t * 2.1 + i * 2.09;
        bafs[i].position.set(
          Math.cos(a) * (0.08 + fase * 0.1),
          0.16 + fase * 0.34,
          Math.sin(a) * (0.08 + fase * 0.1)
        );
        bafs[i].scale.setScalar(Math.sin(fase * Math.PI) * 1.2 + 0.25);
      }
      base.rotation.z = ent?.anim === ANIM.FERIT ? Math.sin(t * 28) * 0.12 : 0;
    },
  });
}

export default crearItemVisual;
