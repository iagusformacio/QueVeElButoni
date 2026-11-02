/**
 * R14 · L'espardenyada s'ha de VORE (ELENA).
 *
 *   node proves/espardenyada.prova.mjs
 *
 * La persona va demanar: «animació de colp, so, el Butoni bota, icona «ràpid»
 * uns segons i una bafarada de la Iaia». Ací es comprova el que decidix la
 * JUGABILITAT (lo visual de l'ART i el text de la Iaia no es poden provar
 * sense navegador):
 *   1. s'emet `MA_BUFETADA` (el motor hi penja l'animació de la Mà i el
 *      director del contingut, la bafarada);
 *   2. s'emet `SO` de colp i un `FX` de pols als peus;
 *   3. el Butoni BOTA: `ent.y` puja i torna a zero (±0,42 s);
 *   4. la faena va un 50 % més de pressa mentres dura (`_impuls`);
 *   5. `rapidFins` queda marcat uns segons perquè el HUD el puga pintar.
 */
import { prova, igual, cert, dades, resum } from './arnes.mjs';
import { Bucle, EV, crearContext, MONSTRE } from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';

console.log('R14 · ESPARDENYADA VISIBLE');

const moduls = Array.isArray(jugabilitat) ? jugabilitat : [jugabilitat];

function partida() {
  const ctx = crearContext(structuredClone(dades), { llavor: 3, prova: true });
  for (const m of moduls) m.init?.(ctx);
  ctx.iniciarPartida();
  return { ctx, bucle: new Bucle(ctx, moduls) };
}

/** El primer Butoni i els esdeveniments que ens interessen. */
function espiar(ctx) {
  const vist = { bufetada: 0, so: [], fx: [] };
  ctx.bus.on(EV.MA_BUFETADA, () => { vist.bufetada++; });
  ctx.bus.on(EV.SO, (d) => { vist.so.push(d?.nom); });
  ctx.bus.on(EV.FX, (d) => { vist.fx.push(d?.tipus); });
  return vist;
}

const { ctx, bucle } = partida();
const [butoni] = ctx.entitats.perTipus(MONSTRE.BUTONI);
const vist = espiar(ctx);

prova('l’espardenyada emet colp, so i pols', () => {
  const ma = ctx.serveis.obtenir('joc.ma');
  igual(ma.espardenyada(butoni), true, 'la Mà accepta l’espardenyada');
  igual(vist.bufetada >= 1, true, 'MA_BUFETADA emés (el motor i la Iaia el gasten)');
  cert(vist.so.includes('bufetada'), 'so de colp');
  cert(vist.fx.includes('pols'), 'pols als peus');
});

prova('el Butoni bota i torna a terra', () => {
  let maxim = 0;
  for (let i = 0; i < Math.round(1.0 / (1 / 20)); i++) {
    bucle.pas(1 / 20);
    maxim = Math.max(maxim, butoni.y ?? 0);
  }
  cert(maxim > 0.1, `s’ha alçat ${maxim.toFixed(2)} caselles`);
  cert((butoni.y ?? 0) < 0.02, 'ha tornat a terra');
});

prova('mentres dura, treballa més de pressa', () => {
  const eq = ctx.dades.equilibri;
  const impuls = eq.espardenyada?.multiplicadorFeina ?? 1.5;
  cert(butoni.animVel >= impuls - 0.01, `animVel = ${butoni.animVel} (ha de ser ${impuls})`);
  cert((butoni.dades.rapidFins ?? 0) > ctx.estat.temps.segons,
    'la marca de «ràpid» encara és viva');
});

resum();
