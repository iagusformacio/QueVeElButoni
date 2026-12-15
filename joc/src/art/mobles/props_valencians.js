/**
 * Mobles i objectes valencians de casa (joc/src/art/mobles/props_valencians.js):
 *   R23.5 · «3–5 coses de casa a cada sala» — la casa del Butoni ha de tindre coses de poble.
 *
 * Cada peça és una geometria fusionada (un sol Mesh) amb colors de vèrtex, feta amb
 * primitives i `prepararPeca`, igual que `sales_vida.js`. Cap peça passa de ~430 triangles.
 *
 *   cadira_bova    cadira de bova valenciana, seient d'espart, potes tornejades   ~0,98 m
 *   cantir         càntir d'aigua de fang, dues anses, bec de degotar            ~0,36 m
 *   ristra_alls    ristra d'alls penjada d'un cordell (origen = clau, penja cap avall) ~0,52 m
 *   rajola_sant    rajola de sant emmarcada, blau de Manises i blanc               0,24 x 0,30 m
 *   ventall        ventall obert de paper, barnilles de fusta                     ~0,30 m
 *   falla_menuda   ninot de falla xicotet damunt del cadafal (per al Taller)     ~0,55 m
 *   cove_taronges  coveta d'espart amb taronges de l'Horta                       ~0,30 m
 *   cresol         cresol d'oli amb flama xicoteta (llum de taula)               ~0,22 m
 *
 * Colors: només PALETA (C15 / V-04). El color viu queda per als caramels, el foc i la màgia;
 * per això el ventall i la rajola van en paper, blau de Manises apagat i coure, no en pintura
 * de circ. Tots els objectes tenen la base a y = 0 (excepte la ristra, que penja).
 */
import * as THREE from 'three';
import { CELDA_ATLES } from '../textures.js';
import { PALETA } from '../materials.js';
import { prepararPeca, fusionarGeometries } from '../esquelet.js';

/** Versió d'esta entrega (R23.5). */
export const VERSIO_PROPS = '23.5.0';

const TAU = Math.PI * 2;

function afegir(base) {
  return (geom, color, celda, opcions) => {
    base.push(prepararPeca(geom, color, celda, opcions || {}));
  };
}

/** Normalitza la base de la peça a y = 0 (com fa sales_vida.js). */
function normalitzarBase(geom) {
  geom.computeBoundingBox();
  if (geom.boundingBox && Math.abs(geom.boundingBox.min.y) > 1e-4) {
    geom.translate(0, -geom.boundingBox.min.y, 0);
    geom.computeBoundingBox();
  }
  return geom;
}

/** Compta triangles d'una geometria (indexada o no). */
export function comptarTriangles(geom) {
  if (!geom) return 0;
  const n = geom.index ? geom.index.count : geom.attributes.position.count;
  return Math.round(n / 3);
}

// ─────────────────────────────────────────────────────────────────────────────
// 1 · CADIRA DE BOVA
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Cadira de bova valenciana: seient d'espart trenat, potes tornejades, respatller de
 * tres barres corbades. És la cadira de la cuina de la Iaia, la que sempre balla.
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaCadiraBova() {
  const p = [];
  const af = afegir(p);
  const F = PALETA.fusta;
  const FC = PALETA.fusta_clara;
  const FF = PALETA.fusta_fosca;

  // Potes tornejades: un sol cilindre de 6 cares (barat) i el pom del darrere
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * 0.185;
      const z = sz * 0.165;
      af(new THREE.CylinderGeometry(0.023, 0.032, 0.44, 6), F, CELDA_ATLES.FUSTA, {
        pos: [x, 0.22, z], soroll: 0.0018, llavor: 3 + sx + sz,
      });
      if (sz < 0) {
        af(new THREE.SphereGeometry(0.028, 4, 3), FC, CELDA_ATLES.FUSTA, {
          pos: [x, 0.437, z], escala: [1, 1.25, 1],
        });
      }
    }
  }

  // Bastiment del seient
  af(new THREE.BoxGeometry(0.44, 0.055, 0.40), F, CELDA_ATLES.FUSTA, {
    pos: [0, 0.44, 0], soroll: 0.0018, llavor: 11,
  });

  // Seient d'espart: 4 llistons trenats amb dos tons alterns (fa l'ombra del trenat)
  for (let i = 0; i < 4; i++) {
    const z = -0.135 + i * 0.09;
    af(new THREE.BoxGeometry(0.34, 0.022, 0.078), i % 2 ? PALETA.foc_palid : PALETA.coure, CELDA_ATLES.ESPART, {
      pos: [0, 0.475, z], soroll: 0.0016, llavor: 20 + i,
    });
  }
  // Dos llistons prims al llarg, perquè el trenat es creue sense tapar-lo
  for (const x of [-0.115, 0.115]) {
    af(new THREE.BoxGeometry(0.026, 0.010, 0.34), PALETA.fusta_fosca, CELDA_ATLES.ESPART, {
      pos: [x, 0.487, 0], soroll: 0.001,
    });
  }

  // Respatller: dos muntants inclinats i tres barres corbades
  for (const sx of [-1, 1]) {
    af(new THREE.CylinderGeometry(0.021, 0.025, 0.55, 6), F, CELDA_ATLES.FUSTA, {
      pos: [sx * 0.175, 0.72, -0.155], rot: [0.09, 0, 0], soroll: 0.0015, llavor: 31 + sx,
    });
  }
  af(new THREE.CylinderGeometry(0.026, 0.026, 0.40, 8), FC, CELDA_ATLES.FUSTA, {
    pos: [0, 0.965, -0.135], rot: [0, 0, Math.PI / 2], soroll: 0.0012, llavor: 41,
  });
  af(new THREE.CylinderGeometry(0.019, 0.019, 0.35, 7), F, CELDA_ATLES.FUSTA, {
    pos: [0, 0.80, -0.145], rot: [0, 0, Math.PI / 2], soroll: 0.0012, llavor: 42,
  });
  af(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 7), FF, CELDA_ATLES.FUSTA, {
    pos: [0, 0.64, -0.152], rot: [0, 0, Math.PI / 2], soroll: 0.001, llavor: 43,
  });

  // Travessers baixos (l'aspa que aguanta la cadira quan balla)
  af(new THREE.CylinderGeometry(0.012, 0.012, 0.33, 6), FF, CELDA_ATLES.FUSTA, {
    pos: [0, 0.13, 0.165], rot: [0, 0, Math.PI / 2],
  });
  af(new THREE.CylinderGeometry(0.012, 0.012, 0.33, 6), FF, CELDA_ATLES.FUSTA, {
    pos: [0, 0.13, -0.165], rot: [0, 0, Math.PI / 2],
  });

  return normalitzarBase(fusionarGeometries(p));
}

// ─────────────────────────────────────────────────────────────────────────────
// 2 · CÀNTIR
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Càntir de fang roig, panxut, amb dues anses i broc de degotar. El que porta aigua del Pou.
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaCantir() {
  const p = [];
  const af = afegir(p);
  const T = PALETA.coure;
  const TD = PALETA.fusta_fosca;

  // Cos: perfil girat (lathe) de 9 punts, 10 cares
  const perfil = [
    [0.000, 0.000], [0.062, 0.006], [0.098, 0.035], [0.118, 0.095],
    [0.121, 0.155], [0.108, 0.210], [0.077, 0.255], [0.049, 0.285],
    [0.044, 0.320], [0.055, 0.330],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  af(new THREE.LatheGeometry(perfil, 10), T, CELDA_ATLES.PEDRA, { soroll: 0.0022, llavor: 7 });

  // Boca i coll (una anella més fosca per a llegir el forat)
  af(new THREE.CylinderGeometry(0.052, 0.045, 0.026, 10, 1, true), TD, CELDA_ATLES.PEDRA, {
    pos: [0, 0.343, 0],
  });
  af(new THREE.TorusGeometry(0.052, 0.007, 3, 9), TD, CELDA_ATLES.PEDRA, {
    pos: [0, 0.356, 0], rot: [Math.PI / 2, 0, 0],
  });

  // Broc de degotar (el càntir valencià sempre té el bec unflat i curt)
  af(new THREE.CylinderGeometry(0.013, 0.022, 0.052, 6), T, CELDA_ATLES.PEDRA, {
    pos: [0.052, 0.312, 0], rot: [0, 0, -0.75], soroll: 0.0012, llavor: 12,
  });
  af(new THREE.TorusGeometry(0.013, 0.004, 3, 8), TD, CELDA_ATLES.PEDRA, {
    pos: [0.068, 0.330, 0], rot: [0, 0, -0.75],
  });

  // Dues anses: arc de 132° que naix del muscle i mor al coll (C oberta cap al cos)
  for (const sx of [-1, 1]) {
    af(new THREE.TorusGeometry(0.052, 0.0095, 4, 8, 2.30), TD, CELDA_ATLES.PEDRA, {
      pos: [sx * 0.062, 0.272, 0], rot: [0, 0, sx > 0 ? -1.15 : Math.PI + 1.15],
      escala: [1, 1.12, 1],
    });
  }

  // Fang ratllat a la panxa: dos anells prims
  for (const [y, r] of [[0.095, 0.119], [0.205, 0.111]]) {
    af(new THREE.TorusGeometry(r, 0.005, 3, 10), PALETA.paper, CELDA_ATLES.TELA, {
      pos: [0, y, 0], rot: [Math.PI / 2, 0, 0],
    });
  }

  return normalitzarBase(fusionarGeometries(p));
}

// ─────────────────────────────────────────────────────────────────────────────
// 3 · RISTRA D'ALLS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Ristra d'alls penjada. L'origen és el clau de dalt: la resta penja cap a y negatiu.
 * Pensada per a clavar-se a la paret amb `pos` i un xic de `rot` perquè balance.
 * @param {{caps?: number, llavor?: number}} [opcions]
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaRistraAlls(opcions = {}) {
  const caps = Math.max(6, Math.min(16, opcions.caps || 9));
  const llavor = opcions.llavor || 1;
  const p = [];
  const af = afegir(p);
  const BLANC = PALETA.llum;
  const OMBRA = PALETA.pedra_clara;
  const PALLA = PALETA.foc_palid;

  // Cordell i anella de dalt
  af(new THREE.TorusGeometry(0.026, 0.007, 3, 8), PALETA.coure, CELDA_ATLES.ESPART, {
    pos: [0, -0.022, 0],
  });
  af(new THREE.CylinderGeometry(0.006, 0.006, 0.10, 4), PALETA.coure, CELDA_ATLES.ESPART, {
    pos: [0, -0.085, 0],
  });

  // Caps d'all: esfèriques aixafades, en espiral, cada volta unflades
  let s = llavor;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < caps; i++) {
    const t = i / (caps - 1);
    const y = -0.13 - t * 0.36;
    const angle = i * 2.1;
    const radi = i < 3 ? 0.012 : 0.026;
    const x = Math.cos(angle) * radi * (0.5 + rnd() * 0.7);
    const z = Math.sin(angle) * radi * (0.5 + rnd() * 0.7);
    const mida = 0.040 - t * 0.009 + rnd() * 0.005;
    af(new THREE.SphereGeometry(mida, 6, 4), i % 3 === 0 ? OMBRA : BLANC, CELDA_ATLES.OS, {
      pos: [x, y, z], escala: [1, 1.28, 1], rot: [rnd() * 0.5, angle, rnd() * 0.5],
      soroll: 0.0032, llavor: 30 + i + llavor,
    });
    // Punta prima de l'all
    af(new THREE.CylinderGeometry(0.004, 0.010, 0.020, 4), OMBRA, CELDA_ATLES.OS, {
      pos: [x, y + mida * 1.30, z], rot: [0.2, angle, 0.1],
    });
  }

  // Fulles seques de la coroneta
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.4;
    af(new THREE.ConeGeometry(0.013, 0.11, 4), PALLA, CELDA_ATLES.PALLA, {
      pos: [Math.cos(a) * 0.024, -0.105, Math.sin(a) * 0.024],
      rot: [Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55],
      soroll: 0.002, llavor: 60 + i,
    });
  }

  return fusionarGeometries(p);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4 · RAJOLA DE SANT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Rajola de sant: marc de blau de Manises, fons de paper i la figura del sant en blau apagat.
 * Origen a la base (z = 0, mirant cap a +Z). Per a penjar a la paret: y = 1,35 m.
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaRajolaSant() {
  const p = [];
  const af = afegir(p);
  const BLAU = 0x285e9a;
  const BLAU_CLAR = PALETA.pedra_mitjana;
  const PAPER = PALETA.paper;
  const A = 0.24;
  const H = 0.30;

  // Marc: 4 barres bisellades
  af(new THREE.BoxGeometry(A, 0.035, 0.026), BLAU, CELDA_ATLES.SOCARRAT, { pos: [0, H / 2 - 0.017, 0] });
  af(new THREE.BoxGeometry(A, 0.035, 0.026), BLAU, CELDA_ATLES.SOCARRAT, { pos: [0, -H / 2 + 0.017, 0] });
  af(new THREE.BoxGeometry(0.035, H, 0.026), BLAU, CELDA_ATLES.SOCARRAT, { pos: [-A / 2 + 0.017, 0, 0] });
  af(new THREE.BoxGeometry(0.035, H, 0.026), BLAU, CELDA_ATLES.SOCARRAT, { pos: [A / 2 - 0.017, 0, 0] });

  // Fons blanc trencadís (dos tons perquè no semble plàstic)
  af(new THREE.BoxGeometry(A - 0.05, H - 0.05, 0.018), PAPER, CELDA_ATLES.TELA, { pos: [0, 0, 0.002] });
  af(new THREE.BoxGeometry(A - 0.075, H - 0.075, 0.020), PALETA.llum, CELDA_ATLES.TELA, { pos: [0, 0.002, 0.004] });

  // Figura: aurèola, cap, cos, llibre i bàcul
  af(new THREE.TorusGeometry(0.040, 0.007, 4, 12), PALETA.or, CELDA_ATLES.SOCARRAT, {
    pos: [-0.004, 0.055, 0.014],
  });
  af(new THREE.SphereGeometry(0.023, 7, 5), PALETA.pedra_clara, CELDA_ATLES.SOCARRAT, {
    pos: [-0.004, 0.055, 0.016], escala: [0.92, 1.1, 0.7],
  });
  af(new THREE.CylinderGeometry(0.017, 0.046, 0.115, 6), BLAU_CLAR, CELDA_ATLES.SOCARRAT, {
    pos: [-0.004, -0.030, 0.015], escala: [1, 1, 0.55],
  });
  af(new THREE.BoxGeometry(0.052, 0.030, 0.014), PALETA.fusta, CELDA_ATLES.SOCARRAT, {
    pos: [0.026, -0.052, 0.020], rot: [0, 0, -0.2],
  });
  af(new THREE.CylinderGeometry(0.0055, 0.0055, 0.135, 5), PALETA.or, CELDA_ATLES.SOCARRAT, {
    pos: [-0.045, -0.026, 0.018], rot: [0, 0, 0.09],
  });

  // Rajoles de cartel·la als cantons (el típic «quatre cantonades» de Manises)
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      af(new THREE.BoxGeometry(0.030, 0.030, 0.010), PALETA.pedra_clara, CELDA_ATLES.SOCARRAT, {
        pos: [sx * (A / 2 - 0.038), sy * (H / 2 - 0.038), 0.016], rot: [0, 0, Math.PI / 4],
      });
    }
  }

  // Clau de penjar
  af(new THREE.SphereGeometry(0.008, 5, 4), PALETA.coure, CELDA_ATLES.METALL, { pos: [0, H / 2 + 0.004, -0.004] });

  // Origen a la base (com tots els objectes): per a penjar-la, y = alçada de la paret
  return normalitzarBase(fusionarGeometries(p));
}

// ─────────────────────────────────────────────────────────────────────────────
// 5 · VENTALL
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Ventall obert: 8 plecs de paper alterns (clar/fosc), 7 barnilles de fusta que ixen del
 * rebló i una orla de coure al rivet. Origen al rebló de baix; el full s'obri cap amunt
 * (y de 0 a 0,145). Per a penjar-lo a la paret: y + 0,02 i gir Y de cara a la cambra.
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaVentall() {
  const p = [];
  const af = afegir(p);
  const RADI = 0.140;
  const PLEG = Math.PI / 8;
  const FUSTA = PALETA.fusta_clara;
  const OU = PALETA.coure;

  // Full: 8 tascons de paper alterns (la diferència de to fa el plec sense gastar polígons)
  for (let i = 0; i < 8; i++) {
    const a0 = i * PLEG;
    af(new THREE.CircleGeometry(RADI, 2, a0, PLEG * 0.94), i % 2 ? PALETA.caramel_roig : PALETA.paper, CELDA_ATLES.TELA, {
      pos: [0, 0, 0.006],
    });
  }
  // Darrere del paper (perquè el ventall es veja per les dos cares)
  af(new THREE.CircleGeometry(RADI, 16, 0, Math.PI), PALETA.pedra_clara, CELDA_ATLES.TELA, {
    pos: [0, 0, 0.002], rot: [0, Math.PI, 0],
  });

  // Barnilles: de baix del rebló fins passat el rivet
  for (let i = 0; i < 7; i++) {
    const a = 0.06 + (i / 6) * (Math.PI - 0.12);
    const llarg = 0.152;
    af(new THREE.BoxGeometry(0.0085, llarg, 0.006), FUSTA, CELDA_ATLES.FUSTA, {
      pos: [Math.cos(a) * llarg * 0.5, Math.sin(a) * llarg * 0.5 - 0.006, 0.004],
      rot: [0, 0, a - Math.PI / 2], soroll: 0.0009, llavor: 70 + i,
    });
  }

  // Orla de coure al rivet del paper
  af(new THREE.TorusGeometry(RADI, 0.0045, 3, 12, Math.PI), OU, CELDA_ATLES.METALL, {
    pos: [0, 0, 0.008],
  });

  // Pintura apagada: una flor de tres pètals menuda al bell mig del paper
  [[-0.017, 0.086, 0.011], [0.017, 0.086, 0.011], [0, 0.106, 0.012]].forEach(([x, y, r]) => {
    af(new THREE.CircleGeometry(r, 7), PALETA.pedra_mitjana, CELDA_ATLES.TELA, { pos: [x, y, 0.009] });
  });
  af(new THREE.CircleGeometry(0.006, 6), PALETA.or, CELDA_ATLES.METALL, { pos: [0, 0.092, 0.010] });

  // Rebló de coure
  af(new THREE.SphereGeometry(0.011, 6, 4), OU, CELDA_ATLES.METALL, { pos: [0, 0, 0.010], escala: [1, 1, 0.65] });

  return fusionarGeometries(p);
}

// ─────────────────────────────────────────────────────────────────────────────
// 6 · FALLA MENUDA
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Ninot de falla xicotet damunt d'un cadafal de fusta pintada. Per al Taller: n'hi ha d'haver
 * uns quants, torts i de mides distintes, que és com es veu un taller de falles.
 * @param {{actitud?: 'dreta'|'torta'}} [opcions]
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaFallaMenuda(opcions = {}) {
  const torta = opcions.actitud === 'torta';
  const p = [];
  const af = afegir(p);
  const PAPER = PALETA.paper;
  const VERMELL = PALETA.coure;
  const BLAU = 0x285e9a;
  const OU = PALETA.or;

  // Cadafal: dos graons de fusta pintada de fosc (res de roig de circ)
  af(new THREE.BoxGeometry(0.26, 0.035, 0.26), PALETA.fusta_fosca, CELDA_ATLES.FUSTA, {
    pos: [0, 0.017, 0], soroll: 0.0015, llavor: 5,
  });
  af(new THREE.BoxGeometry(0.20, 0.030, 0.20), BLAU, CELDA_ATLES.FUSTA, {
    pos: [0, 0.049, 0], soroll: 0.0015, llavor: 6,
  });
  af(new THREE.BoxGeometry(0.190, 0.008, 0.190), OU, CELDA_ATLES.FUSTA, {
    pos: [0, 0.066, 0],
  });

  const base = 0.064;
  const gir = torta ? 0.06 : 0.0;

  // Capa i cos del ninot
  af(new THREE.CylinderGeometry(0.048, 0.072, 0.135, 8), PAPER, CELDA_ATLES.TELA, {
    pos: [0, base + 0.067, 0], rot: [gir * 0.4, 0.3, gir * 0.25], escala: [1, 1, 0.72],
    soroll: 0.0025, llavor: 13,
  });
  af(new THREE.CylinderGeometry(0.035, 0.050, 0.115, 7), VERMELL, CELDA_ATLES.TELA, {
    pos: [gir * 0.3, base + 0.190, 0], rot: [gir * 0.5, 0.5, -gir * 0.3], escala: [1, 1, 0.7],
    soroll: 0.0022, llavor: 14,
  });
  // Faixa ampla a la cintura (l'únic daurat de la figureta)
  af(new THREE.CylinderGeometry(0.051, 0.053, 0.013, 7), OU, CELDA_ATLES.TELA, {
    pos: [gir * 0.3, base + 0.137, 0], escala: [1, 1, 0.72],
  });

  // Braços curts (un amunt, un baix) amb mà
  af(new THREE.CylinderGeometry(0.010, 0.012, 0.078, 5), PAPER, CELDA_ATLES.TELA, {
    pos: [0.044, base + 0.198, 0.004], rot: [0.1, 0, -1.15],
  });
  af(new THREE.SphereGeometry(0.013, 5, 4), PALETA.pedra_clara, CELDA_ATLES.PELL, { pos: [0.076, base + 0.214, 0.006] });
  af(new THREE.CylinderGeometry(0.010, 0.012, 0.072, 5), PAPER, CELDA_ATLES.TELA, {
    pos: [-0.040, base + 0.166, 0.004], rot: [0.1, 0, 0.85],
  });
  af(new THREE.SphereGeometry(0.013, 5, 4), PALETA.pedra_clara, CELDA_ATLES.PELL, { pos: [-0.068, base + 0.148, 0.006] });

  // Cap i barret alt
  af(new THREE.SphereGeometry(0.040, 8, 6), PALETA.pedra_clara, CELDA_ATLES.PELL, {
    pos: [gir * 0.8, base + 0.272, 0], escala: [0.95, 1.08, 0.92], soroll: 0.003, llavor: 17,
  });
  af(new THREE.CylinderGeometry(0.043, 0.047, 0.011, 8), BLAU, CELDA_ATLES.TELA, {
    pos: [gir * 0.8, base + 0.303, 0],
  });
  af(new THREE.CylinderGeometry(0.030, 0.037, 0.072, 8), BLAU, CELDA_ATLES.TELA, {
    pos: [gir * 0.9, base + 0.344, 0], rot: [gir * 0.6, 0, -gir * 0.5], soroll: 0.002, llavor: 18,
  });
  // Cara: dos ulls petits (no brillen: esta feta de cartó)
  for (const sx of [-1, 1]) {
    af(new THREE.SphereGeometry(0.0055, 4, 3), PALETA.pedra_fosca, CELDA_ATLES.ULL_GROC, {
      pos: [gir * 0.8 + sx * 0.013, base + 0.278, 0.036],
    });
  }

  // Banderí amb el pal
  af(new THREE.CylinderGeometry(0.005, 0.005, 0.26, 4), PALETA.fusta, CELDA_ATLES.FUSTA, {
    pos: [-0.085, base + 0.125, -0.02],
  });
  af(new THREE.BoxGeometry(0.070, 0.044, 0.004), OU, CELDA_ATLES.TELA, {
    pos: [-0.052, base + 0.235, -0.02], rot: [0, 0.25, 0.06],
  });

  return normalitzarBase(fusionarGeometries(p));
}

// ─────────────────────────────────────────────────────────────────────────────
// 7 · COVE DE TARONGES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Coveta d'espart amb taronges de l'Horta. Omple un racó de sala sense gastar polígons.
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaCoveTaronges() {
  const p = [];
  const af = afegir(p);
  const ESPART = PALETA.coure;
  const ESPART_F = PALETA.fusta_fosca;
  const TARONJA = PALETA.foc_palid;

  // Cos del cove, obert de dalt
  af(new THREE.CylinderGeometry(0.155, 0.115, 0.20, 10, 1, true), ESPART, CELDA_ATLES.ESPART, {
    pos: [0, 0.10, 0], soroll: 0.0035, llavor: 21,
  });
  af(new THREE.CylinderGeometry(0.112, 0.112, 0.020, 10), ESPART_F, CELDA_ATLES.ESPART, {
    pos: [0, 0.010, 0],
  });
  // Vora gruixuda i dos cèrcols
  af(new THREE.TorusGeometry(0.155, 0.014, 4, 12), ESPART_F, CELDA_ATLES.ESPART, {
    pos: [0, 0.198, 0], rot: [Math.PI / 2, 0, 0],
  });
  for (const y of [0.075, 0.140]) {
    af(new THREE.TorusGeometry(0.128 + (0.198 - y) * 0.20, 0.0075, 3, 10), ESPART_F, CELDA_ATLES.ESPART, {
      pos: [0, y, 0], rot: [Math.PI / 2, 0, 0],
    });
  }
  // Nansa
  af(new THREE.TorusGeometry(0.055, 0.008, 3, 6, Math.PI), ESPART_F, CELDA_ATLES.ESPART, {
    pos: [0.10, 0.205, 0], rot: [0, 0, -0.35],
  });

  // Taronges: 5 a la vista, amb un to més groc les del fons
  const llocs = [
    [-0.058, 0.205, 0.020], [0.010, 0.208, -0.048], [0.070, 0.203, 0.014],
    [-0.020, 0.248, 0.006], [0.048, 0.247, -0.020],
  ];
  llocs.forEach((pos, i) => {
    af(new THREE.SphereGeometry(0.0435, 6, 4), i % 3 === 2 ? PALETA.foc_palid : TARONJA, CELDA_ATLES.PELL, {
      pos, escala: [1, 0.94, 1], soroll: 0.0035, llavor: 40 + i,
    });
    if (i > 1) af(new THREE.OctahedronGeometry(0.018), 0x66ae47, CELDA_ATLES.TELA, {
      pos: [pos[0] + 0.018, pos[1] + 0.043, pos[2]], escala: [1.54, 0.27, 0.64], rot: [0, i, 0.25],
    });
    af(new THREE.CylinderGeometry(0.006, 0.008, 0.010, 4), PALETA.fusta_fosca, CELDA_ATLES.FUSTA, {
      pos: [pos[0], pos[1] + 0.042, pos[2]],
    });
  });

  return normalitzarBase(fusionarGeometries(p));
}

// ─────────────────────────────────────────────────────────────────────────────
// 8 · CRESOL
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Cresol d'oli: plateta, tija, oli i flama. La llum que la Iaia porta d'una cambra a l'altra
 * quan no hi ha el Butoni per espantar els herois.
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaCresol() {
  const p = [];
  const af = afegir(p);
  const COURE = PALETA.coure;
  const FERRO = PALETA.pedra_fosca;
  const OLIVA = PALETA.or;

  af(new THREE.CylinderGeometry(0.056, 0.050, 0.014, 9), COURE, CELDA_ATLES.METALL, {
    pos: [0, 0.007, 0], soroll: 0.0015, llavor: 3,
  });
  af(new THREE.CylinderGeometry(0.013, 0.020, 0.058, 7), FERRO, CELDA_ATLES.METALL, { pos: [0, 0.043, 0] });
  af(new THREE.SphereGeometry(0.020, 7, 5), COURE, CELDA_ATLES.METALL, { pos: [0, 0.076, 0], escala: [1, 0.8, 1] });
  // Copa de l'oli
  af(new THREE.CylinderGeometry(0.046, 0.030, 0.032, 9), COURE, CELDA_ATLES.METALL, { pos: [0, 0.098, 0] });
  af(new THREE.CylinderGeometry(0.040, 0.040, 0.006, 9), OLIVA, CELDA_ATLES.METALL, { pos: [0, 0.112, 0] });
  // Bec per on ix el ble
  af(new THREE.CylinderGeometry(0.009, 0.013, 0.030, 6), COURE, CELDA_ATLES.METALL, {
    pos: [0.040, 0.108, 0], rot: [0, 0, -0.95],
  });
  // Nansa de ferro
  af(new THREE.TorusGeometry(0.030, 0.006, 4, 9, Math.PI * 1.2), FERRO, CELDA_ATLES.METALL, {
    pos: [-0.045, 0.100, 0], rot: [0, 0, 1.5],
  });
  // Ble i flama (única cosa que pot ser viva)
  af(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 4), PALETA.llum, CELDA_ATLES.PALLA, {
    pos: [0, 0.128, 0],
  });
  af(new THREE.ConeGeometry(0.011, 0.042, 6), PALETA.foc, CELDA_ATLES.LLUM_MAGICA, {
    pos: [0, 0.158, 0], soroll: 0.0015, llavor: 8,
  });
  af(new THREE.ConeGeometry(0.0055, 0.022, 5), PALETA.paper, CELDA_ATLES.LLUM_MAGICA, {
    pos: [0, 0.152, 0], rot: [0, 0, 0.2],
  });

  return normalitzarBase(fusionarGeometries(p));
}

// ─────────────────────────────────────────────────────────────────────────────
// Catàleg
// ─────────────────────────────────────────────────────────────────────────────

/** Fàbriques indexades per identificador. */
const FABRIQUES = Object.freeze({
  cadira_bova: construirGeometriaCadiraBova,
  cantir: construirGeometriaCantir,
  ristra_alls: construirGeometriaRistraAlls,
  rajola_sant: construirGeometriaRajolaSant,
  ventall: construirGeometriaVentall,
  falla_menuda: construirGeometriaFallaMenuda,
  cove_taronges: construirGeometriaCoveTaronges,
  cresol: construirGeometriaCresol,
});

/**
 * Fitxa de cada objecte: nom de poble, sala on encaixa, alçada real i si va a la paret.
 * `sala` és suggeriment, no obligació: qualsevol pot anar a qualsevol cambra.
 */
export const PROPS = Object.freeze({
  cadira_bova: Object.freeze({
    nom: 'Cadira de bova', alcada: 0.98, parets: false, triangles: 320,
    sala: 'bar', descripcio: 'Seient d\'espart i potes tornejades. La cadira que sempre balla.',
  }),
  cantir: Object.freeze({
    nom: 'Càntir', alcada: 0.36, parets: false, triangles: 260,
    sala: 'raco', descripcio: 'Fang roig, dues anses, bec de degotar. Porta l\'aigua del Pou.',
  }),
  ristra_alls: Object.freeze({
    nom: 'Ristra d\'alls', alcada: 0.54, parets: true, triangles: 300,
    sala: 'cau', descripcio: 'Penja de la paret; l\'origen és el clau i creix cap avall.',
  }),
  rajola_sant: Object.freeze({
    nom: 'Rajola de sant', alcada: 0.30, parets: true, triangles: 190,
    sala: 'trinquet', descripcio: 'Blau de Manises i paper. A la paret: y = 1,35 m i de cara a la sala.',
  }),
  ventall: Object.freeze({
    nom: 'Ventall', alcada: 0.15, parets: true, triangles: 230,
    sala: 'rondalles', descripcio: 'Paper amb plecs, barnilles de fusta i orla de coure. Origen al rebló de baix.',
  }),
  falla_menuda: Object.freeze({
    nom: 'Falla menuda', alcada: 0.47, parets: false, triangles: 280,
    sala: 'taller', descripcio: 'Ninot damunt del cadafal. Al Taller n\'hi ha d\'haver tres o quatre.',
  }),
  cove_taronges: Object.freeze({
    nom: 'Cove de taronges', alcada: 0.30, parets: false, triangles: 250,
    sala: 'sac', descripcio: 'Espart i taronges de l\'Horta. Omple un racó buit.',
  }),
  cresol: Object.freeze({
    nom: 'Cresol', alcada: 0.19, parets: false, triangles: 160,
    sala: 'forn', descripcio: 'Llum d\'oli xicoteta. El podeu encendre si voleu claror càlida.',
  }),
});

/** Identificadors en orde de catàleg. */
export const ORDRE_PROPS = Object.freeze(Object.keys(PROPS));

/**
 * Construeix la geometria d'un objecte pel seu identificador.
 * @param {string} id Un de ORDRE_PROPS.
 * @param {object} [opcions] Passades a la fàbrica (p. ex. `{caps: 10}` per a la ristra).
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaProp(id, opcions = {}) {
  const fabrica = FABRIQUES[id];
  if (!fabrica) {
    throw new Error('[props_valencians] objecte desconegut: ' + id + ' (vàlids: ' + ORDRE_PROPS.join(', ') + ')');
  }
  return fabrica(opcions);
}

/**
 * Construeix una malla llesta per a l'escena: ombra rebuda i projectada, `name = prop_<id>`.
 * @param {string} id Un de ORDRE_PROPS.
 * @param {THREE.Material} material Normalment `obtenirMaterialMoble()`.
 * @param {object} [opcions]
 * @returns {THREE.Mesh}
 */
export function crearMallaProp(id, material, opcions = {}) {
  const geom = construirGeometriaProp(id, opcions);
  const malla = new THREE.Mesh(geom, material);
  malla.name = 'prop_' + id;
  malla.castShadow = true;
  malla.receiveShadow = true;
  malla.userData.propValencia = id;
  if (opcions.pos) malla.position.set(opcions.pos[0], opcions.pos[1], opcions.pos[2]);
  if (typeof opcions.girY === 'number') malla.rotation.y = opcions.girY;
  if (typeof opcions.escala === 'number') malla.scale.setScalar(opcions.escala);
  return malla;
}

/**
 * Comprova que totes les fàbriques es poden construir i retorna les mètriques reals.
 * Útil per a la prova i per a saber quant gasta cada objecte.
 * @returns {{id: string, triangles: number, alcada: number, amplada: number, fons: number}[]}
 */
export function amidarProps() {
  const files = [];
  for (const id of ORDRE_PROPS) {
    const geom = construirGeometriaProp(id);
    geom.computeBoundingBox();
    const bb = geom.boundingBox;
    files.push({
      id,
      triangles: comptarTriangles(geom),
      alcada: +(bb.max.y - bb.min.y).toFixed(3),
      amplada: +(bb.max.x - bb.min.x).toFixed(3),
      fons: +(bb.max.z - bb.min.z).toFixed(3),
    });
    geom.dispose();
  }
  return files;
}
