/**
 * BUG 23:30 · «Els Butonis estan AL COSTAT de la paret marcada i no fan res»
 * (ELENA · R14.7) — la precisió que va donar la persona a Claude.
 *
 *   node proves/butonis_faena.prova.mjs
 *
 * No és el moviment: és l'ASSIGNACIÓ. Ací es prova exactament el que va manar
 * Claude:
 *   1. quatre Butonis passejant (partida ja començada, sense tocar-los);
 *   2. es marquen sis parets **adjacents a on estan**;
 *   3. **els quatre comencen a cavar en menys de 3 s de joc** sense que ningú
 *      els agafe amb la Mà ni els menege;
 *   4. i, mentres estan ociosos, **cada Butoni torna a mirar el tauler com a
 *      molt cada 2 s** (que cap quede «adormit» amb una marca al costat).
 */
import { prova, igual, cert, dades, resum } from './arnes.mjs';
import { Bucle, EV, crearContext, MONSTRE, TERRENY, ANIM } from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';

console.log('R14.7 · ASSIGNACIÓ DE FAENA (Butonis quiets vora una paret marcada)');

const moduls = Array.isArray(jugabilitat) ? jugabilitat : [jugabilitat];
const DT = 1 / 20; // el tick de veritat (DT_FIX)

/** Partida nova amb el tutorial desactivat i els Butonis ja passejant. */
function partidaAmbPasseig(segonsPasseig = 12) {
  const ctx = crearContext(structuredClone(dades), { llavor: 5, prova: true });
  for (const m of moduls) m.init?.(ctx);
  ctx.iniciarPartida();
  const bucle = new Bucle(ctx, moduls);
  for (let i = 0; i < Math.round(segonsPasseig / DT); i++) bucle.pas(DT);
  return { ctx, bucle };
}

/** Una paret cavable amb accés el més prop possible d'un punt. */
function paretPropDe(ctx, x, z, usades) {
  let millor = null;
  let distancia = Infinity;
  ctx.mapa.perCada((cx, cz) => {
    if (!ctx.mapa.dins(cx, cz) || !ctx.mapa.esCavable(cx, cz) || !ctx.mapa.revelat(cx, cz)) return;
    if (usades.has(`${cx},${cz}`)) return;
    const veins = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (!veins.some(([dx, dz]) => ctx.mapa.esCaminable(cx + dx, cz + dz))) return;
    const d = Math.hypot(cx + 0.5 - x, cz + 0.5 - z);
    if (d < distancia) { distancia = d; millor = { x: cx, z: cz, d }; }
  });
  return millor;
}

prova('quatre Butonis ociosos vora sis parets marcades comencen a cavar en < 3 s', () => {
  const { ctx, bucle } = partidaAmbPasseig(12);
  const butonis = ctx.entitats.perTipus(MONSTRE.BUTONI);
  igual(butonis.length, 4, 'hi ha quatre Butonis');

  // Sis parets el més prop possible de cada Butoni (una per Butoni i dos més).
  const usades = new Set();
  const parets = [];
  for (const b of [...butonis, ...butonis.slice(0, 2)]) {
    const p = paretPropDe(ctx, b.x, b.z, usades);
    if (!p) continue;
    usades.add(`${p.x},${p.z}`);
    parets.push(p);
  }
  igual(parets.length, 6, 'hi ha sis parets cavables prop dels Butonis');
  cert(Math.max(...parets.map((p) => p.d)) < 6, 'les parets són a tocar dels Butonis');
  for (const p of parets) ctx.mapa.posarMarca(p.x, p.z, true);

  // Cap Butoni tocat: només passa el temps.
  const t0 = ctx.estat.temps.segons;
  const comencen = new Map();
  for (let i = 0; i < Math.round(20 / DT); i++) {
    bucle.pas(DT);
    const t = ctx.estat.temps.segons - t0;
    for (const b of ctx.entitats.perTipus(MONSTRE.BUTONI)) {
      if (comencen.has(b.id)) continue;
      const cavant = b.anim === ANIM.CAVAR
        || (b.dades?.tasca?.tipus === 'cavar' && Math.hypot(b.x - b.dades.tasca.x, b.z - b.dades.tasca.z) < 2.2);
      if (cavant) comencen.set(b.id, +t.toFixed(2));
    }
    if (comencen.size === 4) break;
  }
  const tots = [...comencen.values()];
  igual(comencen.size, 4, `els quatre s'han posat a cavar (${JSON.stringify([...comencen])})`);
  cert(tots.length && Math.max(...tots) < 3, `el més lent ha trigat ${Math.max(...tots).toFixed(2)} s (< 3 s)`);
});

prova('un Butoni ociós torna a mirar el tauler com a molt cada 2 s', () => {
  const { ctx, bucle } = partidaAmbPasseig(6);
  const tauler = ctx.serveis.obtenir('joc.tasques');
  // Marc temporal a `millorPer`: quants Butonis distints el consulten i cada quant.
  const consultes = new Map();
  const original = tauler.millorPer.bind(tauler);
  tauler.millorPer = (ent, filtre) => {
    const t = ctx.estat.temps.segons;
    const llista = consultes.get(ent.id) ?? [];
    llista.push(t);
    consultes.set(ent.id, llista);
    return original(ent, filtre);
  };
  const t0 = ctx.estat.temps.segons;
  for (let i = 0; i < Math.round(6 / DT); i++) bucle.pas(DT);
  void t0;
  for (const b of ctx.entitats.perTipus(MONSTRE.BUTONI)) {
    const t = consultes.get(b.id) ?? [];
    const buit = t.length < 3;
    const pitjor = t.length < 2 ? Infinity : Math.max(...t.slice(1).map((v, i) => v - t[i]));
    cert(!buit && pitjor <= 2,
      `Butoni ${b.id}: ${t.length} consultes, espera màxima ${Number.isFinite(pitjor) ? pitjor.toFixed(2) : '—'} s`);
  }
});

prova('una paret marcada a prop no es queda reservada per un Butoni que no hi va', () => {
  const { ctx, bucle } = partidaAmbPasseig(10);
  const [b] = ctx.entitats.perTipus(MONSTRE.BUTONI);
  const p = paretPropDe(ctx, b.x, b.z, new Set());
  ctx.mapa.posarMarca(p.x, p.z, true);
  const tauler = ctx.serveis.obtenir('joc.tasques');
  let reservadaMorta = 0;
  for (let i = 0; i < Math.round(15 / DT); i++) {
    bucle.pas(DT);
    const t = tauler.llista.find((q) => q.tipus === 'cavar' && q.x === p.x && q.z === p.z);
    if (!t) continue;
    for (const id of t.reservats) {
      const ent = ctx.entitats.get(id);
      if (!ent) { reservadaMorta++; continue; }
      const te = ent.dades?.tasca === t;
      const hiVa = ent.dades?.objectiu === `cavar:${p.x},${p.z}`
        || Math.hypot(ent.x - p.x, ent.z - p.z) < 2.5;
      if (te && !hiVa && ent.anim !== ANIM.CAVAR) reservadaMorta++;
    }
  }
  cert(reservadaMorta < 40, `reserves mortes: ${reservadaMorta} ticks (llindar 40)`);
  cert(ctx.mapa.terreny(p.x, p.z) === TERRENY.SOL, 'la paret marcada s\'ha acabat cavant');
});

/* ── R14.7 · el despertador i l'avís de la paret inalcançable ─────────── */

prova('el despertador lleva l’espera a un Butoni ociós (paret orfe)', () => {
  const { ctx } = partidaAmbPasseig(10);
  const tauler = ctx.serveis.obtenir('joc.tasques');
  const b = ctx.entitats.perTipus(MONSTRE.BUTONI)[0];
  const p = paretPropDe(ctx, b.x, b.z, new Set());
  ctx.mapa.posarMarca(p.x, p.z, true);
  tauler.refrescar(); // el tauler veu la paret marcada
  const id = `cavar:${p.x},${p.z}`;
  const tasca = tauler.perId.get(id);
  igual(!!tasca, true, 'la paret marcada és al tauler');
  igual(tasca.reservats.size, 0, 'encara no la té ningú');

  // La petjada del bug: el Butoni «recorda» que evita eixa paret 30 s.
  b.dades.tasca = null;
  b.dades.objectiu = null;
  b.dades.fallides = { [id]: ctx.estat.temps.segons + 30 };
  const abans = tauler.despertades;
  const r = tauler.despertar();
  igual(r.desperts >= 1, true, `el despertador ha vist ${r.desperts} esperes`);
  cert(!b.dades.fallides?.[id], 'l’espera s’ha esborrat');
  cert(tauler.despertades > abans, `el tauler compta els desperts (${tauler.despertades})`);
  igual(tauler._brut, true, 'el tauler es refrescarà al tick següent');
});

prova('una paret marcada sense pas avisa la Iaia en compte d’estar muta', () => {
  const { ctx, bucle } = partidaAmbPasseig(4);
  const tauler = ctx.serveis.obtenir('joc.tasques');
  // Una paret cavable dins d'una massa tancada: cap veí caminable.
  let illa = null;
  ctx.mapa.perCada((x, z) => {
    if (illa) return;
    if (!ctx.mapa.dins(x, z) || !ctx.mapa.esCavable(x, z) || !ctx.mapa.revelat(x, z)) return;
    const veins = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (veins.some(([dx, dz]) => ctx.mapa.esCaminable(x + dx, z + dz))) return;
    illa = { x, z };
  });
  if (!illa) { cert(true, 'el nivell no té cap paret sense pas (res a avisar)'); return; }
  const avisos = [];
  ctx.bus.on(EV.MENTORA, (d) => { if (d?.clau === 'mentora.paret_sense_pas') avisos.push(d); });
  ctx.mapa.posarMarca(illa.x, illa.z, true);
  for (let i = 0; i < Math.round(4 / DT); i++) bucle.pas(DT);
  igual(tauler.senseAcces.length >= 1, true, 'el tauler ha vist la paret sense accés');
  igual(avisos.length, 1, 'la Iaia avisa una volta');
  cert((avisos[0]?.text ?? '').length <= 140, 'el text no passa de 140 caràcters');
  // I no repetix l'avís cada tick.
  for (let i = 0; i < Math.round(10 / DT); i++) bucle.pas(DT);
  igual(avisos.length, 1, 'no repetix l’avís abans de 20 s');
});

resum();
