/**
 * Proves del NUCLI (sense navegador). Propietari inicial: COORDINADOR; les amplia el PROFESSOR.
 * Executar des de la carpeta joc/:   node proves/nucli.prova.mjs
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  crearContext, Bucle, EV, TERRENY, BANDOL, SALA, MONSTRE, FASE, DT_FIX, SEGONS_PER_MINUT_JOC,
  CATEGORIA_DE_TIPUS, TIPUS_VISUALS,
} from '../src/nucli/index.js';

const arrel = join(dirname(fileURLToPath(import.meta.url)), '..');
const json = (f) => JSON.parse(readFileSync(join(arrel, 'dades', f), 'utf8'));
const dades = { equilibri: json('equilibri.json'), nivell: json('nivell1.json'), textos: json('textos_va.json'), bestiari: json('bestiari.json') };

let ok = 0, ko = 0;
const prova = (nom, fn) => {
  try { fn(); ok++; console.log('  ✔', nom); }
  catch (e) { ko++; console.log('  ✘', nom, '\n     →', e.message); }
};
const igual = (a, b, msg = '') => { if (a !== b) throw new Error(`${msg} esperava ${JSON.stringify(b)} i és ${JSON.stringify(a)}`); };
const cert = (v, msg = 'hauria de ser cert') => { if (!v) throw new Error(msg); };

console.log('NUCLI');
const ctx = crearContext(dades, { llavor: 1 });
const { mapa, sales, entitats, bus, estat, t } = ctx;

prova('el mapa fa 48×48', () => { igual(mapa.amplada, 48); igual(mapa.alcada, 48); });
prova('la vora és roca', () => { igual(mapa.terreny(0, 0), TERRENY.ROCA); igual(mapa.terreny(47, 30), TERRENY.ROCA); });
prova('fora del mapa és roca i no caminable', () => { igual(mapa.terreny(-1, 5), TERRENY.ROCA); cert(!mapa.esCaminable(99, 99)); });
prova('la Perola existix, és 3×3 i està bloquejada', () => {
  const p = sales.perTipus(SALA.PEROLA);
  igual(p.length, 1); igual(p[0].caselles.length, 9);
  cert(mapa.bloquejat(24, 24)); cert(!mapa.esCaminable(24, 24));
});
prova('el Pou és neutral fins que es colonitza', () => { igual(sales.perTipus(SALA.POU)[0].propietari, BANDOL.NEUTRAL); });
prova('la zona inicial és dels monstres', () => { cert(mapa.esSolDe(21, 21, BANDOL.MONSTRES)); });
prova('les vetes tenen 600 caramels', () => { igual(mapa.caramels(29, 21), 600); });
prova('l\'Almoina està amagada', () => { cert(!mapa.revelat(20, 8)); cert(mapa.revelat(24, 24)); });
prova('els objectes del nivell existixen', () => {
  igual(entitats.perTipus('pila_caramels').length, 3);
  igual(entitats.perTipus('drac_penjat').length, 1);
});
prova('cada tipus d\'entitat té categoria', () => { for (const tp of TIPUS_VISUALS) cert(CATEGORIA_DE_TIPUS[tp], tp); });

prova('posarTerreny emet MAPA_CANVI', () => {
  let n = 0; const off = bus.on(EV.MAPA_CANVI, () => n++);
  mapa.posarTerreny(20, 22, TERRENY.SOL); off(); igual(n, 1);
});
prova('mapa.lot agrupa en un sol MAPA_CANVI_LOT', () => {
  let n = 0, lot = 0;
  const a = bus.on(EV.MAPA_CANVI, () => n++), b = bus.on(EV.MAPA_CANVI_LOT, (d) => { lot++; igual(d.caselles.length, 3); });
  mapa.lot(() => { mapa.posarMarca(30, 30, true); mapa.posarMarca(31, 30, true); mapa.posarMarca(32, 30, true); });
  a(); b(); igual(n, 0); igual(lot, 1);
});
prova('revelarRegio descobrix l\'Almoina quan s\'hi cava', () => {
  // obrim una casella de terra just al sud de l'Almoina (z=13) i la connectem
  mapa.posarTerreny(24, 13, TERRENY.SOL);
  const n = mapa.revelarRegio(24, 13);
  cert(n > 50, `n'ha revelat ${n}`); cert(mapa.revelat(20, 8)); cert(mapa.revelat(16, 4));
});

prova('crear i eliminar entitats emet esdeveniments', () => {
  const vist = [];
  const a = bus.on(EV.ENTITAT_CREADA, (d) => vist.push('c' + d.id)), b = bus.on(EV.ENTITAT_ELIMINADA, (d) => vist.push('e' + d.id));
  const e = entitats.crear(MONSTRE.BUTONI, { x: 22.5, z: 22.5 });
  igual(e.categoria, 'monstre'); igual(e.bandol, BANDOL.MONSTRES);
  entitats.eliminar(e.id); a(); b();
  igual(vist.join(), `c${e.id},e${e.id}`);
});
prova('aprop ordena per distància', () => {
  const a = entitats.crear(MONSTRE.BUTONI, { x: 10, z: 10 }), b = entitats.crear(MONSTRE.BUTONI, { x: 11, z: 10 });
  const r = entitats.aprop(10.9, 10, 2, (e) => e.tipus === MONSTRE.BUTONI);
  igual(r[0].id, b.id); igual(r[1].id, a.id);
  entitats.eliminar(a.id); entitats.eliminar(b.id);
});
prova('moure orienta l\'entitat (rot = atan2(dx, dz))', () => {
  const e = entitats.crear(MONSTRE.BUTONI, { x: 5, z: 5 });
  entitats.moure(e, 6, 5); cert(Math.abs(e.rot - Math.PI / 2) < 1e-9);
  entitats.eliminar(e.id);
});

prova('gastar no deixa quedar-se en negatiu', () => {
  const abans = estat.recursos.caramels;
  cert(!ctx.gastar({ caramels: abans + 1 }), 'no hauria de poder');
  cert(ctx.gastar({ caramels: 100 }), 'hauria de poder');
  igual(estat.recursos.caramels, abans - 100);
});
prova('canviarRecursos respecta el màxim', () => {
  ctx.canviarRecursos({ por: 1e9 }); igual(estat.recursos.por, estat.recursos.porMax);
});

prova('textos: clau existent, variables i clau que falta', () => {
  igual(t('sala.cau.nom'), 'Cau');
  igual(t('ui.caramels', { n: 7 }), '7 caramels');
  igual(t('no.existix'), '⟨no.existix⟩');
});

prova('el rellotge avança: 1 hora de joc = 300 s', () => {
  const c2 = crearContext(dades, { llavor: 2 });
  const b = new Bucle(c2, []);
  let hores = 0; c2.bus.on(EV.JOC_HORA_EN_PUNT, () => hores++);
  c2.iniciarPartida(); igual(c2.estat.nivell.fase, FASE.JOC);
  const ticks = Math.round((60 * SEGONS_PER_MINUT_JOC) / DT_FIX);
  for (let i = 0; i < ticks; i++) b.tick(DT_FIX);
  igual(c2.estat.temps.hora, 21); igual(c2.estat.temps.minut, 0); igual(hores, 1);
});
prova('en pausa no hi ha ticks', () => {
  const c3 = crearContext(dades, {});
  let n = 0; const b = new Bucle(c3, [{ id: 'x', tick: () => n++ }]);
  c3.iniciarPartida(); c3.pausar(true); b.pas(0.1); igual(n, 0);
  c3.pausar(false); b.pas(0.1); cert(n >= 1);
});
prova('un mòdul que falla no atura els altres', () => {
  const c4 = crearContext(dades, {});
  let n = 0;
  const err = console.error; console.error = () => {};
  const b = new Bucle(c4, [{ id: 'dolent', frame: () => { throw new Error('pum'); } }, { id: 'bo', frame: () => n++ }]);
  b.pas(0.016); console.error = err; igual(n, 1);
});

console.log(`\n${ok} correctes, ${ko} fallades`);
process.exit(ko ? 1 : 0);
