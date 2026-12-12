/** M-04: la pila de caramels robada es marca sempre (encara que no estiga revelada). */
import { prova, cert, igual, dades, resum } from './arnes.mjs';
import { crearContext, ITEM, MONSTRE } from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';

function fixture() {
  const ctx = crearContext(structuredClone(dades), { llavor: 5, prova: true });
  for (const m of jugabilitat) m.init?.(ctx);
  ctx.iniciarPartida();
  const tauler = ctx.serveis.obtenir('joc.tasques');
  // Sense Sac no hi ha espai i cap pila genera tasca: en donem espai al test.
  const economia = ctx.serveis.obtenir('joc.economia');
  economia.espai = () => 50;
  // Una casella caminable i no revelada (darrere de la boira).
  const { mapa } = ctx;
  let hid = null;
  for (let z = 1; z < mapa.alcada - 1 && !hid; z++) {
    for (let x = 1; x < mapa.amplada - 1 && !hid; x++) {
      if (!mapa.revelat(x, z) && mapa.esCaminable(x, z)) hid = { x, z };
    }
  }
  return { ctx, tauler, hid };
}

const recollirs = (tauler, pila) => tauler.llista
  .filter((t) => t.tipus === 'recollir' && t.dades?.entitatId === pila.id);

prova('una pila robada no revelada genera tasca de recollir', () => {
  const { ctx, tauler, hid } = fixture();
  cert(hid, 'cal una casella no revelada per al test');
  const pila = ctx.entitats.crear(ITEM.CARAMELS, {
    x: hid.x + 0.5, z: hid.z + 0.5, dades: { quantitat: 12, robada: true },
  });
  tauler.refrescar();
  igual(recollirs(tauler, pila).length, 1);
});

prova('una pila normal no revelada no genera tasca (com abans)', () => {
  const { ctx, tauler, hid } = fixture();
  const pila = ctx.entitats.crear(ITEM.CARAMELS, {
    x: hid.x + 0.5, z: hid.z + 0.5, dades: { quantitat: 12 },
  });
  tauler.refrescar();
  igual(recollirs(tauler, pila).length, 0);
});

prova('una pila robada buida no genera tasca', () => {
  const { ctx, tauler, hid } = fixture();
  const pila = ctx.entitats.crear(ITEM.CARAMELS, {
    x: hid.x + 0.5, z: hid.z + 0.5, dades: { quantitat: 0, robada: true },
  });
  tauler.refrescar();
  igual(recollirs(tauler, pila).length, 0);
});

resum();
