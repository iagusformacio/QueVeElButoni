/**
 * T-01 R15 · els dos rellotges del joc
 * -------------------------------------------------------------------------
 * El tauler demanava al PROFESSOR la «separació temps.sim». Estes proves fixen
 * les **propietats observables** del rellotge nou, sense dir com està fet per
 * dins (si demà canvia el nom del camp, les proves han d'adaptar-se soles).
 *
 * Per què existix este rellotge: el tutorial clava `temps.segons` mentre està
 * actiu perquè no cauen onades ni hores damunt d'un novell. Però mig joc mesura
 * DURADES amb `segons` (espardenyada, refredaments d'encanteri, icones de cura,
 * feines), i eixes durades es quedaven parades amb el tutorial. Amb `temps.sim`
 * —que els ticks avancen sempre que hi ha simulació— les durades tornen a
 * córrer mentres el calendari està quiet.
 *
 * El que NO fa `sim`: avançar en pausa global ni fora de la fase JOC (el bucle
 * no crida `tick()`), ni anar a ritme real (va amb els ticks, o siga que la
 * velocitat ×3 el multiplica, com ha de ser).
 */
import { provaAsync, igual, cert, dades, resum } from './arnes.mjs';
import { DT_FIX, Bucle, crearContext } from '../src/nucli/index.js';
import jug from '../src/jugabilitat/index.js';

const sim = (b, s) => { for (let i = 0; i < Math.round(s / DT_FIX); i++) b.pas(DT_FIX); };

async function partida({ iniciar = true } = {}) {
  const ctx = crearContext(structuredClone(dades), { llavor: 1, prova: false });
  for (const m of jug) await m.init?.(ctx);
  const b = new Bucle(ctx, jug);
  if (iniciar) ctx.iniciarPartida();
  return { ctx, b, api: ctx.serveis.obtenir('joc.tutorial') };
}

await provaAsync('el rellotge de simulació comença a zero i coincidix amb la nit al principi', async () => {
  const { ctx } = await partida();
  igual(ctx.estat.temps.sim, 0);
  igual(ctx.estat.temps.segons, 0);
});

await provaAsync('cada segon de joc avança el rellotge de simulació', async () => {
  const { ctx, b, api } = await partida();
  cert(api.saltar());
  sim(b, 2);
  cert(ctx.estat.temps.sim >= 1.95 && ctx.estat.temps.sim <= 2.06, `sim=${ctx.estat.temps.sim}`);
  igual(Math.round(ctx.estat.temps.segons), Math.round(ctx.estat.temps.sim));
});

await provaAsync('amb el tutorial en marxa el calendari es clava però la simulació seguix', async () => {
  const { ctx, b, api } = await partida();
  cert(api.estat().actiu, 'el tutorial hauria d’estar actiu');
  const nitAbans = ctx.estat.temps.segons;
  sim(b, 6);
  igual(ctx.estat.temps.segons, nitAbans, 'el calendari de nit no es pot moure amb el tutorial');
  cert(ctx.estat.temps.sim >= 5.9, `la simulació s’hauria d’haver mogut: sim=${ctx.estat.temps.sim}`);
});

await provaAsync('en pausa global no es mou cap dels dos rellotges', async () => {
  const { ctx, b } = await partida();
  ctx.pausar(true);
  const simAbans = ctx.estat.temps.sim;
  const nitAbans = ctx.estat.temps.segons;
  sim(b, 5);
  igual(ctx.estat.temps.sim, simAbans, 'la simulació no es pot moure en pausa');
  igual(ctx.estat.temps.segons, nitAbans, 'la nit no es pot moure en pausa');
});

await provaAsync('en el menú (fora de la fase JOC) no es mou res', async () => {
  const { ctx, b } = await partida({ iniciar: false });
  const simAbans = ctx.estat.temps.sim;
  sim(b, 3);
  igual(ctx.estat.temps.sim, simAbans);
});

await provaAsync('a ×3 la simulació avança tres voltes més de pressa', async () => {
  const { ctx, b, api } = await partida();
  cert(api.saltar());
  ctx.posarVelocitat(3);
  const abans = ctx.estat.temps.sim;
  sim(b, 1);
  const fet = ctx.estat.temps.sim - abans;
  cert(fet >= 2.85 && fet <= 3.15, `en 1 s real a ×3 hauria de fer ~3 s de simulació, i n’ha fet ${fet.toFixed(2)}`);
});

await provaAsync('saltar el tutorial no fa botar la simulació', async () => {
  const { ctx, b, api } = await partida();
  sim(b, 4);
  const abans = ctx.estat.temps.sim;
  cert(api.saltar());
  sim(b, 1);
  const fet = ctx.estat.temps.sim - abans;
  cert(fet >= 0.95 && fet <= 1.35, `saltar no ha de regalar temps: ${fet.toFixed(2)} s per 1 s`);
});

await provaAsync('el rellotge de simulació no recula mai (ni en pausa, ni amb el tutorial)', async () => {
  // És l’única propietat que ha de valer sempre: si algun dia algú «arregla» el
  // tutorial tornant a clavar el rellotge bo, esta prova cau.
  const { ctx, b, api } = await partida();
  const vistos = [ctx.estat.temps.sim];
  sim(b, 2); vistos.push(ctx.estat.temps.sim);
  ctx.pausar(true); sim(b, 2); vistos.push(ctx.estat.temps.sim);
  ctx.pausar(false); sim(b, 2); vistos.push(ctx.estat.temps.sim);
  cert(api.comencar()); sim(b, 2); vistos.push(ctx.estat.temps.sim);
  cert(api.saltar()); sim(b, 2); vistos.push(ctx.estat.temps.sim);
  for (let i = 1; i < vistos.length; i++) {
    cert(vistos[i] >= vistos[i - 1], `ha reculat: ${vistos[i - 1]} → ${vistos[i]}`);
  }
  cert(vistos[vistos.length - 1] >= 5.5, `al final hauria d’haver avançat: ${vistos[vistos.length - 1]}`);
});

resum();
