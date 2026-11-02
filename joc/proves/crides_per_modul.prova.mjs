/**
 * D3 · lector de draw calls per mòdul — prova.
 * Arbre d'escena de mentida (sense THREE): grup marcat → malles, instàncies,
 * amagats, grups nous sense marcar i el text que veu F3.
 */
import { prova, igual, cert, resum } from './arnes.mjs';
import {
  comptar, text, modulDe, mesurarDelta, liniesPerAlHud, MODUL_DESCONEGUT,
} from '../src/motor/lector_crides.js';

/** Malla falsa: el mínim que mira el lector. */
const malla = (n = 1, tris = 12) => ({
  isMesh: true, visible: true, parent: null,
  geometry: { index: { count: tris * 3 } },
  children: [], name: `m${n}`,
});

/** InstancedMesh falsa. */
const inst = (count) => ({
  isInstancedMesh: true, count, visible: true, parent: null,
  geometry: { index: { count: 36 } },
  children: [],
});

/** Grup fals. */
const grup = (modul, fills = [], visible = true) => {
  const g = { visible, children: fills, parent: null, userData: modul ? { modul } : {} };
  for (const c of fills) c.parent = g;
  return g;
};

const arrelBuida = () => grup(null, []);

prova('comptar: un mòdul amb dos malles = 2 crides', () => {
  const arrel = grup(null, [grup('mapa', [malla(), malla()])]);
  const t = comptar(arrel);
  igual(t.total.crides, 2);
  igual(t.files.length, 1);
  igual(t.files[0].modul, 'mapa');
  igual(t.files[0].mallas, 2);
});

prova('comptar: una InstancedMesh de 40 = 1 crida i 40 instàncies', () => {
  const arrel = grup(null, [grup('mobles', [inst(40)])]);
  const t = comptar(arrel);
  igual(t.total.crides, 1, 'una instanciada gasta una sola crida');
  igual(t.files[0].instancies, 40);
  igual(t.files[0].mallas, 0);
});

prova('comptar: >1024 instàncies escalen les crides', () => {
  const arrel = grup(null, [grup('mapa', [inst(2500)])]);
  igual(comptar(arrel).total.crides, 3, '2500 / 1024 → 3');
});

prova('comptar: un grup amagat no compta res del seu subarbre', () => {
  const arrel = grup(null, [grup('ombres', [malla(), malla()], false)]);
  igual(comptar(arrel).total.crides, 0);
});

prova('comptar: una malla amagada dins d’un grup visible no compta', () => {
  const m = malla(); m.visible = false;
  const arrel = grup(null, [grup('torxes', [m, malla()])]);
  igual(comptar(arrel).total.crides, 1);
});

prova('comptar: el que no té marca cau a «altre»', () => {
  const arrel = grup(null, [grup('mapa', [malla()]), grup(null, [malla()])]);
  const t = comptar(arrel);
  igual(t.total.crides, 2);
  const altre = t.files.find((f) => f.modul === MODUL_DESCONEGUT);
  cert(altre && altre.crides === 1, 'hi ha d’haver una crida sense mòdul');
});

prova('modulDe: mana el primer avantpassat amb marca', () => {
  const net = malla();
  const pare = grup('entitats', [net]);
  const avi = grup('mapa', [pare]);
  igual(modulDe(net), 'entitats', 'el pare guanya l’avi');
  igual(modulDe(avi), 'mapa');
});

prova('comptar: ordena de més a menys', () => {
  const arrel = grup(null, [
    grup('a', [malla()]),
    grup('b', [malla(), malla(), malla()]),
    grup('c', [malla(), malla()]),
  ]);
  const t = comptar(arrel);
  igual(t.files.map((f) => f.modul).join(','), 'b,c,a');
});

prova('comptar: triangles es multipliquen per les instàncies', () => {
  const arrel = grup(null, [grup('mapa', [inst(10)])]); // 36/3 = 12 tris × 10
  igual(comptar(arrel).total.triangles, 120);
});

prova('comptar: sense arrel no peta', () => {
  const t = comptar(null);
  igual(t.total.crides, 0);
  igual(t.files.length, 0);
});

prova('text: cap malla → una línia i prou', () => {
  const l = text(comptar(arrelBuida()));
  igual(l.length, 1);
  cert(l[0].includes('cap malla'), 'diu que no hi ha res');
});

prova('text: pinta el total, el percentatge i el detall', () => {
  const arrel = grup(null, [grup('mapa', [malla(), malla(), malla()]), grup('torxes', [inst(8)])]);
  const l = text(comptar(arrel));
  cert(l[0].includes('4 crides'), `el total ha de ser 4: ${l[0]}`);
  cert(l[1].includes('mapa') && l[1].includes('75%'), `mapa al 75%: ${l[1]}`);
  cert(l[2].includes('torxes') && l[2].includes('inst'), `torxes instanciades: ${l[2]}`);
});

prova('text: avisa de les crides sense marcar', () => {
  const arrel = grup(null, [grup('mapa', [malla()]), grup(null, [malla()])]);
  const l = text(comptar(arrel));
  cert(l.some((x) => x.includes('sense mòdul')), 'ha d’avisar');
});

prova('text: retalla a `maxim` i suma la resta', () => {
  const fills = [];
  for (let i = 0; i < 12; i++) fills.push(grup(`m${i}`, [malla()]));
  const l = text(comptar(grup(null, fills)), { maxim: 3 });
  igual(l.length, 1 + 3 + 1, 'títol + 3 files + (+altres)');
  cert(l[l.length - 1].includes('+altres'), 'la darrera és la suma');
});

prova('mesurarDelta: llig el delta de cada mòdul i restaura la visibilitat', () => {
  const gMapa = grup('mapa', [malla(), malla()]);
  const gMobles = grup('mobles', [inst(5)]);
  const arrel = grup(null, [gMapa, gMobles]);
  let calls = 0;
  const renderer = { info: { render: { calls: 0 } } };
  // El pintar de mentida: 1 crida per cada malla visible i 1 per instanciada.
  const pintar = () => {
    calls = 0;
    const compta = (o) => {
      if (!o || o.visible === false) return;
      if (o.isMesh || o.isInstancedMesh) calls++;
      (o.children ?? []).forEach(compta);
    };
    compta(arrel);
    renderer.info.render.calls = calls;
  };
  const r = mesurarDelta(arrel, renderer, pintar);
  igual(r.length, 2);
  igual(r[0].modul, 'mapa');
  igual(r[0].crides, 2);
  igual(r[1].modul, 'mobles');
  igual(r[1].crides, 1);
  cert(gMapa.visible && gMobles.visible, 'tot ha de quedar visible');
});

prova('liniesPerAlHud: si peta, torna una línia i no llança', () => {
  const explosiu = { get children() { throw new Error('boom'); } };
  const l = liniesPerAlHud(explosiu);
  cert(Array.isArray(l) && l[0].includes('error'), 'ha de tornar la línia d’error');
});

resum();
