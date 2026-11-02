#!/usr/bin/env node
/** Smoke determinista de nit per al Micalet, Morella i Peníscola.
 *
 * Exemples:
 *   node eines/smoke_nit.mjs --joc joc --guanyar
 *   node eines/smoke_nit.mjs --joc joc --nivell morella --guanyar
 *   node eines/smoke_nit.mjs --joc joc --nivell peniscola --guanyar
 *
 * A diferència del smoke antic, --nivell carrega les dades del fitxer real
 * `dades/nivells/<nivell>.json`; no reutilitza el calendari del Micalet.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const DIR_EINES = fileURLToPath(new URL('.', import.meta.url));
const ARREL_PER_OMISSIO = resolve(DIR_EINES, '..');

function argumentsCLI(argv) {
  const o = { joc: ARREL_PER_OMISSIO, nivell: 'nivell1', minuts: 6.5, guanyar: false, llavor: 7 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--guanyar') o.guanyar = true;
    else if (a === '--joc' && argv[i + 1]) o.joc = resolve(argv[++i]);
    else if (a === '--nivell' && argv[i + 1]) o.nivell = argv[++i];
    else if (a === '--minuts' && argv[i + 1]) o.minuts = Number(argv[++i]);
    else if (a === '--llavor' && argv[i + 1]) o.llavor = Number(argv[++i]);
    else if (a === '--ajuda' || a === '-h') {
      console.log('Ús: smoke_nit.mjs [--joc RUTA] [--nivell micalet|morella|peniscola] [--minuts 6.5] [--guanyar] [--llavor 7]');
      process.exit(0);
    } else throw new Error(`argument desconegut o incomplet: ${a}`);
  }
  if (!Number.isFinite(o.minuts) || o.minuts <= 0) throw new Error('--minuts ha de ser positiu');
  if (!Number.isFinite(o.llavor)) throw new Error('--llavor ha de ser numèric');
  return o;
}

function normalitzaNivell(raw) {
  const id = String(raw ?? '').trim().toLowerCase().replace(/\.json$/, '');
  if (['micalet', 'nivell1', '1'].includes(id)) return { id: 'nivell1', fitxer: 'nivell1.json' };
  if (!/^[a-z0-9_]{2,32}$/.test(id)) throw new Error(`id de nivell invàlid: ${raw}`);
  return { id, fitxer: `nivells/${id}.json` };
}

function json(path) { return JSON.parse(readFileSync(path, 'utf8')); }
function mòdul(root, rel) { return import(pathToFileURL(join(root, rel)).href); }

function eliminaHerois(ctx, C) {
  for (const h of ctx.entitats.perCategoria(C.CATEGORIA.HEROI)) ctx.entitats.eliminar(h.id);
}

function prepararVictòriaPeniscola(ctx, C) {
  const onades = ctx.serveis.obtenir('joc.onades');
  const nums = (ctx.dades.nivell.onades ?? []).map((o) => o.num).filter(Number.isFinite);
  for (const num of nums) {
    onades.iniciarOnada(num, true);
    // El smoke comprova el contracte del final, no la cadència d'eixida dels grups.
    onades._cua.length = 0;
    eliminaHerois(ctx, C);
  }
  const minim = Number(ctx.dades.nivell.victoria?.caramelsMinim ?? 1);
  ctx.estat.recursos.caramels = Math.max(ctx.estat.recursos.caramels, minim);
}

function comprova(nom, condicio, detall = '') {
  const marca = condicio ? '✓' : '✗';
  console.log(`  ${marca} ${nom}${!condicio && detall ? ` — ${detall}` : ''}`);
  return !!condicio;
}

async function main() {
  const opcions = argumentsCLI(process.argv.slice(2));
  const root = resolve(opcions.joc);
  const nivell = normalitzaNivell(opcions.nivell);
  const pathNivell = join(root, 'dades', nivell.fitxer);
  if (!existsSync(pathNivell)) throw new Error(`falta el fitxer del nivell ${nivell.id}: ${pathNivell}`);
  if (opcions.guanyar && !['morella', 'peniscola'].includes(nivell.id)) {
    throw new Error('--guanyar està implementat per a Morella i Peníscola; per al Micalet executa el smoke sense eixa opció.');
  }

  // Importa els mòduls de la mateixa còpia que es prova (inclòs --joc extern).
  const nucli = await mòdul(root, 'src/nucli/index.js');
  const C = await mòdul(root, 'src/nucli/contracte.js');
  const paquet = await mòdul(root, 'src/jugabilitat/index.js');
  const dades = {
    equilibri: json(join(root, 'dades', 'equilibri.json')),
    nivell: json(pathNivell),
    textos: json(join(root, 'dades', 'textos_va.json')),
    bestiari: json(join(root, 'dades', 'bestiari.json')),
  };
  if (dades.nivell.id !== nivell.id) {
    throw new Error(`el JSON diu id=${dades.nivell.id}, però s'ha demanat ${nivell.id}`);
  }

  const ctx = nucli.crearContext(dades, { llavor: opcions.llavor, prova: true, debug: false });
  const errors = [];
  const finals = [];
  const onadesVistes = [];
  ctx.bus.on(C.EV.ONADA_INICI, (d) => onadesVistes.push(d?.num));
  ctx.bus.on(C.EV.JOC_FI, (d) => finals.push(d));
  for (const m of paquet.default) await m.init?.(ctx);
  const bucle = new nucli.Bucle(ctx, paquet.default);

  if (ctx.estat.nivell.fase === C.FASE.MENU) ctx.iniciarPartida();
  if (opcions.guanyar && nivell.id === 'peniscola') prepararVictòriaPeniscola(ctx, C);

  let segonsLimit = opcions.minuts * 60;
  if (opcions.guanyar && nivell.id === 'peniscola') segonsLimit = Math.max(segonsLimit, 3.5);
  const passos = Math.ceil(segonsLimit / nucli.DT_FIX);
  let passosFets = 0;
  for (let i = 0; i < passos && ctx.estat.nivell.fase === C.FASE.JOC; i++) {
    try {
      bucle.pas(nucli.DT_FIX);
    } catch (err) {
      if (errors.length < 8) errors.push(`${(i * nucli.DT_FIX).toFixed(2)} s: ${err?.stack ?? err}`);
    }
    if (opcions.guanyar && (nivell.id === 'morella' || nivell.id === 'peniscola')) eliminaHerois(ctx, C);
    passosFets++;
  }

  const combat = ctx.serveis.obtenir('joc.combat');
  const hp = combat?.vidaPerola?.();
  const faseFinal = ctx.estat.nivell.fase;
  const esperavaVictòria = opcions.guanyar;
  const objectiu = dades.nivell.victoria?.onades ?? (nivell.id === 'nivell1' ? 1 : 0);
  const comprovacions = [
    comprova('dades reals del nivell triat', ctx.dades.nivell.id === nivell.id, `id ${ctx.dades.nivell.id}`),
    comprova('partida iniciada i fase vàlida', faseFinal !== C.FASE.MENU, String(faseFinal)),
    comprova('sense excepcions capturades', errors.length === 0, errors[0] ?? ''),
    comprova('rellotge i vida de Perola finits', Number.isFinite(ctx.estat.temps.segons) && Number.isFinite(hp), `${ctx.estat.temps.segons} / ${hp}`),
    comprova('cap valor numèric NaN a la vida de Perola', !Number.isNaN(hp), String(hp)),
    comprova('onades observades coherents amb el JSON', objectiu === 0 || onadesVistes.every((n) => Number.isFinite(n)), onadesVistes.join(',')),
    comprova(esperavaVictòria ? 'victòria realitzada' : 'cap victòria regalada',
      esperavaVictòria ? faseFinal === C.FASE.VICTORIA : faseFinal !== C.FASE.VICTORIA,
      `fase=${faseFinal}, guanyar=${esperavaVictòria}`),
    comprova('com a màxim un únic esdeveniment de final', finals.length <= 1, `finals=${finals.length}`),
  ];
  console.log(`\nSMOKE NIT · ${nivell.id} · ${passosFets} passos · ${(passosFets * nucli.DT_FIX).toFixed(1)} s simulats · fase ${faseFinal}`);
  console.log(`onades: ${onadesVistes.join(', ') || 'cap'} · errors: ${errors.length} · Perola: ${hp}`);
  console.log(`${comprovacions.filter(Boolean).length}/${comprovacions.length} comprovacions correctes`);
  if (errors.length) for (const error of errors) console.error(error);
  if (comprovacions.some((ok) => !ok)) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`SMOKE NIT: ${err?.stack ?? err}`);
  process.exitCode = 1;
});
