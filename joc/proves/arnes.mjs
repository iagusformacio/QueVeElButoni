/**
 * Arnés mínim de proves per a Node (sense dependències).
 * Propietari inicial: COORDINADOR. El PROFESSOR el pot ampliar.
 *
 *   import { prova, igual, cert, aprox, dades, nouContext, resum } from './arnes.mjs';
 *   prova('nom', () => { igual(1 + 1, 2); });
 *   resum();   // al final: imprimix el recompte i acaba amb codi 1 si n'hi ha cap de fallada
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';

const arrel = join(dirname(fileURLToPath(import.meta.url)), '..');
const json = (f) => JSON.parse(readFileSync(join(arrel, 'dades', f), 'utf8'));

/** Dades del joc llegides del disc. */
export const dades = {
  equilibri: json('equilibri.json'),
  nivell: json('nivell1.json'),
  textos: json('textos_va.json'),
  bestiari: json('bestiari.json'),
};

let correctes = 0, fallades = 0;

export function prova(nom, fn) {
  try { fn(); correctes++; console.log('  ✔', nom); }
  catch (e) { fallades++; console.log('  ✘', nom, '\n     →', e.message); }
}

export async function provaAsync(nom, fn) {
  try { await fn(); correctes++; console.log('  ✔', nom); }
  catch (e) { fallades++; console.log('  ✘', nom, '\n     →', e.message); }
}

export const igual = (a, b, msg = '') => { if (a !== b) throw new Error(`${msg} esperava ${JSON.stringify(b)} i és ${JSON.stringify(a)}`); };
export const cert = (v, msg = 'hauria de ser cert') => { if (!v) throw new Error(msg); };
export const aprox = (a, b, tol = 1e-6, msg = '') => { if (Math.abs(a - b) > tol) throw new Error(`${msg} esperava ≈${b} i és ${a}`); };

/** Context nou amb les dades reals (còpia profunda perquè cada prova siga independent). */
export function nouContext(config = {}) {
  return crearContext(structuredClone(dades), { llavor: 1, prova: true, ...config });
}

/**
 * Simula N segons de joc amb els mòduls donats (sense navegador).
 *   const ctx = nouContext(); const b = await simular(ctx, [jugabilitat], 60);
 */
export async function simular(ctx, moduls, segons) {
  for (const m of moduls) await m.init?.(ctx);
  const bucle = new Bucle(ctx, moduls);
  if (ctx.estat.nivell.fase === 'menu') ctx.iniciarPartida();
  const ticks = Math.round(segons / DT_FIX);
  for (let i = 0; i < ticks; i++) bucle.tick(DT_FIX);
  return bucle;
}

export function resum() {
  console.log(`\n${correctes} correctes, ${fallades} fallades`);
  if (typeof process !== 'undefined') process.exitCode = fallades ? 1 : 0;
}
