/**
 * Proves d'invariants del contracte i de les dades (P0).
 * Propietari: PROFESSOR.
 *
 * Executar des de la carpeta joc/:
 *   node proves/contracte.prova.mjs
 */
import {
  prova, igual, cert, dades, nouContext, resum,
} from './arnes.mjs';
import {
  EV, TERRENY, BANDOL, SALA, SALES_CONSTRUIBLES, MOBLE, MOBLES_SALA,
  MONSTRE, HEROI, ITEM, TRAMPA, PORTA, PROJECTIL, DECORAT, ENCANTERI,
  CATEGORIA_DE_TIPUS, TIPUS_VISUALS, ANIM, ANIM_OBLIGATORIES, ANIM_OBLIGATORIES_HEROI, ANIM_SUBSTITUTA,
  FX, SO, MUSICA, TEXTURA_TERRENY, MODE, FASE, ICONA,
  HORA_INICI, HORA_MITJANIT, SEGONS_PER_MINUT_JOC, VERSIO_CONTRACTE,
} from '../src/nucli/index.js';

const { equilibri: eq, nivell: niv, textos: txt, bestiari: bes } = dades;
const valors = (obj) => Object.values(obj).filter((v) => typeof v === 'string' || typeof v === 'number');

console.log('CONTRACTE');

/* ───────────── constants ───────────── */

prova('els valors d\'EV són únics', () => {
  const vs = Object.values(EV);
  igual(new Set(vs).size, vs.length);
});

prova('cada moble de MOBLES_SALA és a MOBLE', () => {
  for (const [sala, def] of Object.entries(MOBLES_SALA)) {
    cert(MOBLE.includes(def.moble), `${sala} → ${def.moble}`);
    cert(['totes', 'interiors', 'centre'].includes(def.on), `${sala}.on=${def.on}`);
    cert(Object.values(SALA).includes(sala), `sala desconeguda ${sala}`);
  }
});

prova('SALES_CONSTRUIBLES no inclou Perola ni Pou', () => {
  cert(!SALES_CONSTRUIBLES.includes(SALA.PEROLA));
  cert(!SALES_CONSTRUIBLES.includes(SALA.POU));
  igual(SALES_CONSTRUIBLES.length, 8);
});

prova('cada tipus d\'entitat té categoria i és a TIPUS_VISUALS', () => {
  const tots = [
    ...valors(MONSTRE), ...valors(HEROI), ...valors(ITEM),
    ...valors(TRAMPA), ...valors(PORTA), ...valors(PROJECTIL), ...valors(DECORAT),
  ];
  for (const t of tots) cert(CATEGORIA_DE_TIPUS[t], t);
  igual(TIPUS_VISUALS.length, tots.length);
});

prova('la versió del contracte és 1.1.0', () => {
  igual(VERSIO_CONTRACTE, '1.1.0');
  igual(eq._versio, '1.1.0');
  igual(EV.RECERCA_INICI, 'recerca:inici');
  igual(eq.trampes.ponenta.empenta, 1.3);
  igual(eq.portes.porta_fusta.obertaInicial, false);
  igual(eq.encanteris.crida_butoni.refredament, 5);
  igual(eq.jugabilitat.final.derrotaAmbPorZero, false);
  cert(txt['ui.refredament']);
  cert(txt['estat.trampa']);
  cert(txt['porta.oberta']);
  cert(txt['recerca.inici_fitxa']);
});

prova('ANIM_OBLIGATORIES i ANIM_SUBSTITUTA apunten a ANIM', () => {
  for (const a of ANIM_OBLIGATORIES) cert(Object.values(ANIM).includes(a), a);
  for (const a of ANIM_OBLIGATORIES_HEROI) cert(Object.values(ANIM).includes(a), a);
  cert(!ANIM_OBLIGATORIES_HEROI.includes('penjat'));
  cert(ANIM_OBLIGATORIES.includes('penjat'));
  for (const [de, a] of Object.entries(ANIM_SUBSTITUTA)) {
    cert(Object.values(ANIM).includes(de), de);
    cert(Object.values(ANIM).includes(a), `${de}→${a}`);
  }
});

prova('FX, SO, MUSICA i TEXTURA_TERRENY no tenen duplicats i ruina hi és', () => {
  for (const llista of [FX, SO, MUSICA, TEXTURA_TERRENY, MOBLE]) {
    igual(new Set(llista).size, llista.length);
  }
  cert(TEXTURA_TERRENY.includes('ruina'));
});

prova('el rellotge: 1 hora de joc = 5 minuts reals, de 20 a 24', () => {
  igual(HORA_INICI, 20);
  igual(HORA_MITJANIT, 24);
  igual(SEGONS_PER_MINUT_JOC, 5);
});

prova('MODE, FASE i ICONA tenen els valors esperats', () => {
  for (const m of ['ma', 'sala', 'trampa', 'porta', 'encanteri', 'vendre']) {
    cert(Object.values(MODE).includes(m), m);
  }
  for (const f of ['menu', 'joc', 'victoria', 'derrota']) {
    cert(Object.values(FASE).includes(f), f);
  }
  cert(ICONA.VAGA === 'vaga');
  cert(ICONA.RAPID === 'rapid'); // R14.5 · el dibuix de 11 px el pinta IAGUS
});

/* ───────────── equilibri ───────────── */

prova('equilibri té estadístiques per a cada monstre', () => {
  for (const t of valors(MONSTRE)) {
    const st = eq.monstres[t];
    cert(st, t);
    for (const k of ['vida', 'atac', 'cadencia', 'abast', 'velocitat', 'sou', 'alcada', 'radi']) {
      cert(typeof st[k] === 'number', `${t}.${k}`);
    }
  }
});

prova('equilibri té estadístiques per a cada invasor', () => {
  for (const t of valors(HEROI)) {
    const st = eq.herois[t];
    cert(st, t);
    for (const k of ['vida', 'atac', 'cadencia', 'abast', 'velocitat', 'alcada', 'radi', 'objectiu']) {
      cert(st[k] !== undefined, `${t}.${k}`);
    }
  }
});

prova('equilibri té cost per a cada sala construïble, trampa, porta i encanteri', () => {
  for (const t of SALES_CONSTRUIBLES) cert(typeof eq.sales[t]?.cost === 'number', t);
  for (const t of valors(TRAMPA)) cert(typeof eq.trampes[t]?.cost === 'number', t);
  for (const t of valors(PORTA)) cert(typeof eq.portes[t]?.cost === 'number', t);
  for (const t of valors(ENCANTERI)) cert(typeof eq.encanteris[t]?.por === 'number', t);
});

prova('desbloquejatInici només usa identificadors del contracte', () => {
  for (const t of eq.desbloquejatInici.sales) cert(SALES_CONSTRUIBLES.includes(t), t);
  for (const t of eq.desbloquejatInici.encanteris) cert(valors(ENCANTERI).includes(t), t);
  for (const t of eq.desbloquejatInici.trampes) cert(valors(TRAMPA).includes(t), t);
  for (const t of eq.desbloquejatInici.portes) cert(valors(PORTA).includes(t), t);
});

prova('recerca.ordre: tipus coneguts, costos creixents i sense duplicats', () => {
  const vistos = new Set();
  let costAnt = 0;
  for (const r of eq.recerca.ordre) {
    cert(!vistos.has(r.tipus), `duplicat ${r.tipus}`);
    vistos.add(r.tipus);
    cert(r.cost >= costAnt, `${r.tipus} cost ${r.cost} < ${costAnt}`);
    costAnt = r.cost;
    if (r.categoria === 'sala') cert(valors(SALA).includes(r.tipus), r.tipus);
    else if (r.categoria === 'encanteri') cert(valors(ENCANTERI).includes(r.tipus), r.tipus);
    else if (r.categoria === 'trampa') cert(valors(TRAMPA).includes(r.tipus), r.tipus);
    else if (r.categoria === 'porta') cert(valors(PORTA).includes(r.tipus), r.tipus);
    else throw new Error(`categoria desconeguda ${r.categoria}`);
  }
});

prova('atraccio: cada clau és un monstre i les sales existixen', () => {
  for (const [t, cond] of Object.entries(eq.atraccio)) {
    if (t.startsWith('_')) continue;
    cert(valors(MONSTRE).includes(t), t);
    for (const s of Object.keys(cond.sales ?? {})) cert(valors(SALA).includes(s), `${t}.sales.${s}`);
  }
});

prova('butonis.inici coincidix amb el nivell i el màxim és 20', () => {
  igual(eq.butonis.inici, niv.inici.butonis);
  igual(eq.butonis.maxim, 20);
  igual(eq.pou.maximMonstres, 20);
});

/* ───────────── textos ───────────── */

prova('textos_va.json té nom i descripció per a cada sala, monstre, invasor, encanteri, trampa i porta', () => {
  const falten = [];
  const cal = (prefix, ids) => {
    for (const id of ids) {
      if (!txt[`${prefix}.${id}.nom`]) falten.push(`${prefix}.${id}.nom`);
      if (!txt[`${prefix}.${id}.desc`]) falten.push(`${prefix}.${id}.desc`);
    }
  };
  cal('sala', valors(SALA));
  cal('monstre', valors(MONSTRE));
  cal('heroi', valors(HEROI));
  cal('encanteri', valors(ENCANTERI));
  cal('trampa', valors(TRAMPA));
  cal('porta', valors(PORTA));
  igual(falten.join(', '), '');
});

prova('cada zona, onada i alerta té clau de text', () => {
  for (const z of niv.zones) cert(txt[z.nom], z.nom);
  for (const o of niv.onades) cert(txt[o.nom], o.nom);
  for (const a of ['atac', 'perola', 'robatori', 'gana', 'son', 'vaga', 'sac_ple', 'sense_caramels', 'excavador', 'sense_lloc']) {
    cert(txt[`alerta.${a}`], a);
  }
});

prova('els esdeveniments de mentora tenen la clau al diccionari', () => {
  for (const e of niv.esdeveniments) {
    if (e.tipus === 'mentora') cert(txt[e.clau], e.clau);
  }
});

/* ───────────── nivell ───────────── */

prova('el nivell té 48 files de 48 caràcters', () => {
  igual(niv.amplada, 48);
  igual(niv.alcada, 48);
  igual(niv.files.length, 48);
  for (let z = 0; z < 48; z++) igual(niv.files[z].length, 48, `fila ${z}`);
});

prova('tots els caràcters del mapa tenen llegenda i la llegenda usa TERRENY/BANDOL', () => {
  const usats = new Set();
  for (const fila of niv.files) for (const ch of fila) {
    usats.add(ch);
    cert(niv.llegenda[ch], `caràcter «${ch}»`);
  }
  for (const [ch, def] of Object.entries(niv.llegenda)) {
    cert(TERRENY[def.terreny] !== undefined, `${ch} terreny ${def.terreny}`);
    if (def.propietari) cert(BANDOL[def.propietari] !== undefined, `${ch} bandol ${def.propietari}`);
  }
  cert(usats.size > 5);
});

prova('la Perola coincidix amb les P i el Pou amb les O', () => {
  const de = (ch) => {
    const t = [];
    for (let z = 0; z < 48; z++) for (let x = 0; x < 48; x++) if (niv.files[z][x] === ch) t.push(`${x},${z}`);
    return t.sort();
  };
  const rect3 = (cx, cz) => {
    const t = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) t.push(`${cx + dx},${cz + dz}`);
    return t.sort();
  };
  igual(de('P').join('|'), rect3(niv.perola.x, niv.perola.z).join('|'));
  igual(de('O').join('|'), rect3(niv.pous[0].x, niv.pous[0].z).join('|'));
  igual(de('H').join('|'), `${niv.portaHerois.x},${niv.portaHerois.z}`);
});

prova('les zones són dins del mapa i els rectangles són vàlids', () => {
  const ids = new Set();
  for (const z of niv.zones) {
    cert(!ids.has(z.id), `zona duplicada ${z.id}`);
    ids.add(z.id);
    const [x0, z0, x1, z1] = z.rect;
    cert(x0 >= 0 && z0 >= 0 && x1 < 48 && z1 < 48, z.id);
    cert(x1 >= x0 && z1 >= z0, z.id);
    cert(typeof z.amagada === 'boolean', z.id);
  }
  const seq = niv.zones.find((z) => z.id === 'sequia');
  igual(seq.rect[2], 6, 'la séquia no ha de solapar x=7 (cova del Pou)');
});

prova('les onades estan en ordre, amb número correlatiu i tipus d\'heroi coneguts', () => {
  let horaAnt = -1;
  niv.onades.forEach((o, i) => {
    igual(o.num, i + 1);
    const [h, m] = o.hora.split(':').map(Number);
    const min = h * 60 + m;
    cert(min > horaAnt, `${o.hora} no és després`);
    horaAnt = min;
    cert(o.origen === 'porta' || o.origen === 'excavador', o.origen);
    let n = 0;
    for (const hroi of o.herois) {
      cert(valors(HEROI).includes(hroi.tipus), hroi.tipus);
      cert(eq.herois[hroi.tipus], hroi.tipus);
      cert(hroi.quantitat >= 1, hroi.tipus);
      n += hroi.quantitat;
    }
    cert(n >= 1, `onada ${o.num} buida`);
  });
  cert(niv.onades.at(-1).final === true);
});

prova('excavadors, objectes i esdeveniments usen tipus del contracte', () => {
  for (const ex of niv.excavadors) {
    cert(valors(HEROI).includes(ex.tipus), ex.tipus);
    cert(ex.origen.x >= 0 && ex.origen.x < 48 && ex.origen.z >= 0 && ex.origen.z < 48);
  }
  for (const obj of niv.objectes) {
    cert(CATEGORIA_DE_TIPUS[obj.tipus], obj.tipus);
    cert(obj.x >= 0 && obj.x < 48 && obj.z >= 0 && obj.z < 48);
  }
  for (const e of niv.esdeveniments) {
    cert(['mentora', 'revelar', 'arribada', 'musica'].includes(e.tipus), e.tipus);
    if (e.zona) cert(niv.zones.some((z) => z.id === e.zona), e.zona);
    if (e.monstre) cert(valors(MONSTRE).includes(e.monstre), e.monstre);
  }
});

prova('victòria i derrota del nivell són les del GDD', () => {
  igual(niv.victoria.derrotar, HEROI.FALLERA);
  cert(niv.derrota.perolaSenseVida === true);
});

/* ───────────── nucli carregat ───────────── */

prova('el context carrega Perola 3×3 bloquejada i Pou neutral', () => {
  const ctx = nouContext();
  const perola = ctx.sales.perTipus(SALA.PEROLA);
  igual(perola.length, 1);
  igual(perola[0].caselles.length, 9);
  cert(ctx.mapa.bloquejat(niv.perola.x, niv.perola.z));
  cert(!ctx.mapa.esCaminable(niv.perola.x, niv.perola.z));
  igual(ctx.sales.perTipus(SALA.POU)[0].propietari, BANDOL.NEUTRAL);
  igual(ctx.entitats.perTipus(ITEM.CARAMELS).length, 3);
  igual(ctx.entitats.perTipus(DECORAT.DRAC_PENJAT).length, 1);
  igual(ctx.entitats.perTipus(DECORAT.PORTA_APOSTOLS).length, 1);
});

prova('l\'anell exterior del Pou és sòl caminable (on han d\'aparéixer les criatures)', () => {
  const ctx = nouContext();
  const { x: px, z: pz } = niv.pous[0];
  const caminables = [];
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== 2) continue;
      if (ctx.mapa.esCaminable(px + dx, pz + dz)) caminables.push(`${px + dx},${pz + dz}`);
    }
  }
  cert(caminables.length >= 4, `anell caminable: ${caminables.join(' ')}`);
});

prova('els Butonis inicials NO els crea el nucli (els ha de crear la ELENA)', () => {
  const ctx = nouContext();
  igual(ctx.entitats.perTipus(MONSTRE.BUTONI).length, 0);
});

prova('sales.crear copia el propietari a les caselles', () => {
  const ctx = nouContext();
  const { x, z } = niv.perola;
  // una casella colonitzada lliure al costat de la Perola
  const cx = 21, cz = 21;
  cert(ctx.mapa.esSolDe(cx, cz, BANDOL.MONSTRES));
  const sala = ctx.sales.crear(SALA.CAU, [{ x: cx, z: cz }], BANDOL.MONSTRES);
  igual(ctx.mapa.propietari(cx, cz), BANDOL.MONSTRES);
  igual(ctx.mapa.salaId(cx, cz), sala.id);
});

prova('caramelsQueDeixenEnFugir és boolean (no una cadena)', () => {
  igual(eq.invasors.caramelsQueDeixenEnFugir, true);
});

prova('s\'arranca per damunt de la capacitat de la Perola', () => {
  const ctx = nouContext();
  cert(ctx.estat.recursos.caramels > ctx.estat.recursos.caramelsMax,
    `${ctx.estat.recursos.caramels} ≯ ${ctx.estat.recursos.caramelsMax}`);
  igual(niv.inici.caramels, 2500);
  igual(eq.recursos.capacitatPerola, 1000);
});

/* ───────────── bestiari (estructura; el contingut és de FETS L1) ───────────── */

prova('cada fet del bestiari té text i font', () => {
  const recorre = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node.fets)) {
      for (const f of node.fets) {
        cert(typeof f.text === 'string' && f.text.length > 8, f.text);
        cert(f.font && typeof f.font.titol === 'string', f.text);
      }
    } else {
      for (const v of Object.values(node)) recorre(v);
    }
  };
  recorre(bes);
});

resum();
