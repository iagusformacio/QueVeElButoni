/**
 * BUG 22:47 · «Els Butonis donen voltes i no caven» (ELENA · R14).
 *
 *   node proves/butonis_voltes.prova.mjs
 *
 * La persona ho veia sobretot amb el seu Chrome (fps alts). Ací es força el
 * que de veritat canvia amb els fps: el `dt` de cada fotograma, a 60 i a
 * 144 Hz, i les tres velocitats de joc (×1, ×3, ×5). La simulació va a
 * `DT_FIX` (20 Hz), així que el resultat ha de ser IDÈNTIC a totes.
 *
 * Què es comprova, amb 4 Butonis i 6 parets marcades:
 *   1. les 6 parets s'han cavat en menys de 90 s de joc;
 *   2. cap Butoni abandona una paret més de dos vegades (eixe era el símptoma:
 *      agafar, deixar, agafar-ne una altra… i no cavar mai);
 *   3. el Butoni no vaga més del compte (recorregut/net ≤ 3);
 *   4. a ×1 la primera paret cau en 4–6 s de joc des del clic.
 *
 * La causa (trobada el 28/10 a la nit): `_actualitzarQuietud` feia servir un
 * llindar de 0,12 caselles, però un Butoni que camina avança 2,2 × 0,05 =
 * 0,11 per tick. El joc el tenia per encallat mentres anava a la paret i als
 * 4 s (`segonsEncallat`) li llevava la faena i la marcava com a evitada 6 s.
 */
import { prova, igual, cert, dades, resum } from './arnes.mjs';
import { Bucle, crearContext, TERRENY, MONSTRE } from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';

console.log('BUG 22:47 · ELS BUTONIS NO FAN VOLTES');

const moduls = Array.isArray(jugabilitat) ? jugabilitat : [jugabilitat];
const VEINS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Partida nova amb el tutorial desactivat (el que es prova és la IA, no T‑01).
 * @param {number} velocitat ×1, ×3 o ×5
 * @returns {{ctx: object, bucle: object, tauler: object}}
 */
function partida(velocitat = 1) {
  const ctx = crearContext(structuredClone(dades), { llavor: 7, prova: true });
  for (const m of moduls) m.init?.(ctx);
  ctx.iniciarPartida();
  ctx.estat.temps.velocitat = velocitat;
  const tauler = ctx.serveis.obtenir('joc.tasques');
  return { ctx, bucle: new Bucle(ctx, moduls), tauler };
}

/** Cinc parets cavables amb accés, a prop de la Perola. */
function paretsProperes(ctx, quantes = 6) {
  const perola = ctx.dades.nivell.perola;
  const llista = [];
  ctx.mapa.perCada((x, z) => {
    if (llista.length >= quantes) return;
    if (!ctx.mapa.dins(x, z) || !ctx.mapa.esCavable(x, z) || !ctx.mapa.revelat(x, z)) return;
    if (Math.hypot(x - perola.x, z - perola.z) > 8) return;
    if (!VEINS4.some(([dx, dz]) => ctx.mapa.esCaminable(x + dx, z + dz))) return;
    llista.push({ x, z, t: null });
  });
  return llista;
}

/** Compta els abandonaments de faena de cada Butoni (el símptoma del bug). */
function vigilarAbandonaments(tauler) {
  const comptes = new Map();
  const original = tauler.alliberar.bind(tauler);
  tauler.alliberar = (ent) => {
    if (ent?.dades?.tasca) comptes.set(ent.id, (comptes.get(ent.id) ?? 0) + 1);
    return original(ent);
  };
  return comptes;
}

/**
 * Simula a una freqüència de fotograma concreta fins que cauen totes o fins al
 * límit. Mesura el temps de joc de cada paret i el vagareig de cada Butoni.
 */
function simular({ ctx, bucle }, parets, { fps = 60, limitSegons = 90 } = {}) {
  const dt = 1 / fps;
  const t0 = ctx.estat.temps.segons;
  const recorregut = new Map();
  const inici = new Map();
  for (const b of ctx.entitats.perTipus(MONSTRE.BUTONI)) {
    recorregut.set(b.id, { rec: 0, x: b.x, z: b.z, x0: b.x, z0: b.z });
  }
  const maxPassos = Math.round((limitSegons / dt));
  for (let i = 0; i < maxPassos; i++) {
    bucle.pas(dt);
    const t = ctx.estat.temps.segons;
    for (const b of ctx.entitats.perTipus(MONSTRE.BUTONI)) {
      const r = recorregut.get(b.id);
      r.rec += Math.hypot(b.x - r.x, b.z - r.z);
      r.x = b.x; r.z = b.z;
    }
    for (const p of parets) {
      if (p.t === null && ctx.mapa.terreny(p.x, p.z) === TERRENY.SOL) p.t = +(t - t0).toFixed(2);
    }
    if (parets.every((p) => p.t !== null)) { inici.set('fi', t - t0); break; }
  }
  const vagues = [...recorregut.values()]
    .map((r) => r.rec / Math.max(0.5, Math.hypot(r.x - r.x0, r.z - r.z0)));
  return { vagues, fi: inici.get('fi') ?? null };
}

for (const velocitat of [1, 3, 5]) {
  for (const fps of [60, 144]) {
    prova(`×${velocitat} a ${fps} Hz: les sis parets cauen i ningú no fa voltes`, () => {
      const joc = partida(velocitat);
      const abandonaments = vigilarAbandonaments(joc.tauler);
      const parets = paretsProperes(joc.ctx);
      igual(parets.length, 6, 'hi ha sis parets cavables per a la prova');
      for (const p of parets) joc.ctx.mapa.posarMarca(p.x, p.z, true);

      const { vagues, fi } = simular(joc, parets, { fps, limitSegons: 90 });

      const caigudes = parets.filter((p) => p.t !== null).length;
      igual(caigudes, 6, `×${velocitat} · ${fps} Hz: totes les parets cavades`);
      cert(fi !== null && fi < 90, `×${velocitat} · ${fps} Hz: en menys de 90 s (${fi?.toFixed?.(1)} s)`);
      const pitjor = Math.max(0, ...abandonaments.values());
      cert(pitjor <= 2, `×${velocitat} · ${fps} Hz: cap Butoni abandona més de dos parets (pitjor: ${pitjor})`);
      const vagar = Math.max(0, ...vagues);
      cert(vagar <= 3, `×${velocitat} · ${fps} Hz: ningú no vaga (recorregut/net pitjor: ${vagar.toFixed(1)})`);
    });
  }
}

prova('la primera paret cau en 4–6 s a ×1 (el rellotge de la persona)', () => {
  const joc = partida(1);
  const [paret] = paretsProperes(joc.ctx, 1);
  joc.ctx.mapa.posarMarca(paret.x, paret.z, true);
  const { fi } = simular(joc, [paret], { fps: 60, limitSegons: 30 });
  cert(fi !== null, 'la paret s\'ha cavat');
  cert(fi >= 4 && fi <= 6, `s\'ha cavat en ${fi?.toFixed(2)} s (ha de ser 4–6 s)`);
});

prova('cap Butoni queda «encallat» mentres camina (llindar de quietud)', () => {
  const joc = partida(1);
  const abans = joc.ctx.entitats.perTipus(MONSTRE.BUTONI)
    .map((b) => ({ id: b.id, x: b.x, z: b.z }));
  joc.ctx.mapa.posarMarca(...(() => {
    const [p] = paretsProperes(joc.ctx, 1);
    return [p.x, p.z];
  })(), true);
  for (let i = 0; i < Math.round(2 / (1 / 60)); i++) joc.bucle.pas(1 / 60);
  const quiets = joc.ctx.entitats.perTipus(MONSTRE.BUTONI).filter((b) => {
    const a = abans.find((x) => x.id === b.id);
    return Math.hypot(b.x - a.x, b.z - a.z) > 0.5
      && (joc.ctx.estat.temps.segons - (b.dades.quietDesDe ?? 0)) > 1.5;
  });
  igual(quiets.length, 0, 'qui camina no compta com a encallat');
});

resum();
