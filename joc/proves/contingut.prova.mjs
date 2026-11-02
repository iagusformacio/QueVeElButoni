/**
 * Proves L2 de CONTINGUT (FETS) — sense navegador.
 * Propietari: PROFESSOR.
 *   node proves/contingut.prova.mjs
 */
import { prova, igual, cert, nouContext, resum } from './arnes.mjs';
import { EV } from '../src/nucli/index.js';
import contingut from '../src/contingut/index.js';

console.log('CONTINGUT L2–L5');

const moduls = Array.isArray(contingut) ? contingut : [contingut];

prova('el paquet exporta L3+L4+L5 (UI, menús, so)', () => {
  cert(Array.isArray(contingut) && contingut.length >= 14, `esperava ≥14 mòduls, n'hi ha ${contingut.length}`);
  const ids = contingut.map((m) => m.id);
  for (const id of ['contingut.base', 'contingut.ui.menus', 'contingut.ui.bestiari', 'contingut.ui.final', 'contingut.so.sintetitzador']) {
    cert(ids.includes(id), `falta ${id} en ${ids.join(', ')}`);
  }
});

{
  const ctx = nouContext();
  await (async () => {
    for (const m of moduls) await m.init?.(ctx);
  })();

  prova('init sense #ui no peta (Node)', () => {
    cert(true);
  });

  prova('I7: HUD recerca (inici_fitxa) sense #ui no peta', () => {
    const hud = moduls.find((m) => m.id === 'contingut.ui.hud');
    cert(hud, 'falta contingut.ui.hud');
    ctx.iniciarPartida();
    hud.pintar?.();
    hud.frame?.(0.5);
    cert(typeof hud._pintarRecerca === 'function', 'falta _pintarRecerca');
    const rec = ctx.serveis.obtenir('joc.recerca')?.estat?.();
    if (rec?.nom) {
      const txt = ctx.t('recerca.inici_fitxa', { nom: rec.nom });
      cert(txt.includes(rec.nom) || txt.length > 0, 'recerca.inici_fitxa');
    } else {
      cert(ctx.t('ui.sense_recerca').length > 0);
    }
  });

  prova('el director escolta esdeveniments i emet MENTORA', () => {
    ctx.iniciarPartida();
    let n = 0;
    const off = ctx.bus.on(EV.MENTORA, () => { n++; });
    ctx.bus.emit(EV.ALERTA, { tipus: 'gana', x: 20, z: 24 });
    for (const m of moduls) m.frame?.(0.5, ctx);
    cert(n >= 1, `esperava ≥1 MENTORA, n'hi ha ${n}`);
    off?.();
  });
}

resum();
