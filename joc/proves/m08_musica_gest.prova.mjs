/** #8 · La música no arranca abans del primer gest de la persona. */
import { prova, cert, igual, resum } from './arnes.mjs';
import musica from '../src/contingut/so/musica.js';

const llistes = {};
globalThis.window = {
  addEventListener(nom, fn) { (llistes[nom] ??= new Set()).add(fn); },
  removeEventListener(nom, fn) { llistes[nom]?.delete(fn); },
};
globalThis.location = { search: '' };
const disparar = (nom) => { for (const fn of [...(llistes[nom] ?? [])]) fn({}); };

function muntar(search = '') {
  for (const k of Object.keys(llistes)) delete llistes[k];
  globalThis.location = { search };
  const ctx = { bus: { on() {} }, serveis: { obtenir: () => ({ motor: { audio: null }, volum() {} }) } };
  const mod = Object.create(musica);
  mod.init(ctx);
  return mod;
}

prova('abans de cap gest no hi ha pista sonant', () => {
  const m = muntar();
  igual(m.pista, null);
  cert(m._esperantGest === true);
});

prova('una pista demanada abans del gest s’espera', () => {
  const m = muntar();
  m.posar('crema');
  igual(m.pista, null, 'no ha d’arrancar abans del gest');
});

prova('el primer gest arranca la pista pendent (o el menú)', () => {
  const m = muntar();
  disparar('pointerdown');
  igual(m.pista, 'menu');
  cert(m._esperantGest === false);
  cert(!(llistes.keydown?.size), 'els oients s’han de treure');
});

prova('la pista demanada abans del gest és la que sona en fer-lo', () => {
  const m = muntar();
  m.posar('crema');
  disparar('keydown');
  igual(m.pista, 'crema');
});

prova('amb ?jugar no s’espera el gest', () => {
  const m = muntar('?jugar');
  cert(m._esperantGest !== true);
});

resum();
