/**
 * Estrés de partides — «la nit, trenta voltes» (bateria d'ELENA).
 *
 *   node joc/proves/estres_partides.prova.mjs
 *   node joc/proves/estres_partides.prova.mjs --llavors 1,2,3,4,5,6 --segons 1200
 *   node joc/proves/estres_partides.prova.mjs --profund 12     # 12 llavors × 3 perfils
 *
 * Per què existix: `nit_balance.prova.mjs` simula **una** nit amb **una** llavor. Una nit
 * pot passar per casualitat; el que trenca un joc és la nit 41 amb una altra llavor. Esta
 * bateria simula la mateixa nit amb moltes llavors i tres perfils de defensa, i vigila
 * cada mig segon unes quantes coses que no poden passar **mai**:
 *
 *   1. Cap excepció, cap NaN, en cap llavor ni en cap perfil.
 *   2. La vida de la Perola sempre dins de [0, màxim] (ni negativa ni infinita).
 *   3. Els caramels i la por sempre dins de [0, màxim].
 *   4. Cap entitat amb posició no finita, ni fora del mapa, ni amb vida NaN.
 *   5. El rellotge no va mai arrere i avança també després de mitjanit fins al final.
 *   6. Cada nit acaba exactament una volta (`JOC_FI`), i sempre abans dels 1.800 s (R19.2).
 *   7. **Determinisme:** la mateixa llavor dos voltes dóna exactament el mateix resultat.
 *      Si no fóra així, cap mesura del projecte seria reproduïble.
 *   8. El nombre d'entitats no creix sense aturar-se (piles de caramels, etc.).
 *
 * I, a més de vigilar, **mesura**: repartiment de resultats, segon en què es decidix la nit,
 * onades que ixen i mil·lisegons de CPU per nit. Eixa mesura és equilibri, i és d'ELENA.
 */
import { preparar, encanteris, Bucle, DT_FIX, C, jugabilitat } from './_escenari_nit.mjs';
import { vigilarErrors } from './_vigilancia_errors_r19_2c.mjs';

const args = process.argv.slice(2);
const valor = (nom, perOmissio) => {
  const i = args.indexOf(`--${nom}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : perOmissio;
};
const SEGONS = Number(valor('segons', 1800));
/** Límit dur R6.2/R19.2, sense cinc segons addicionals. */
const MARGE = 0;
const LLAVORS = valor('llavors', null)
  ? valor('llavors').split(',').map((n) => Number(n.trim())).filter(Number.isFinite)
  : [1, 2, 3];
const PROFUND = Number(valor('profund', 0));
const llistaLlavors = PROFUND > 0 ? Array.from({ length: PROFUND }, (_, i) => i + 1) : LLAVORS;
const PERFILS = [
  { nivell: 0, nom: 'sense defensa' },
  { nivell: 1, nom: 'defensa bàsica' },
  { nivell: 2, nom: 'defensa completa' },
];

let correctes = 0;
const fallades = [];
const cert = (cond, text) => {
  if (cond) { correctes++; return true; }
  fallades.push(text);
  process.stdout.write(`  FALLA ${text}\n`);
  return false;
};
const finit = (n) => typeof n === 'number' && Number.isFinite(n);

/** Mira l'estat del món i apunta qualsevol cosa impossible. Torna el nombre de vigilàncies. */
function vigilar(ctx, etiqueta, vigilancies) {
  const r = ctx.estat.recursos;
  // El nivell comença amb més caramels que la capacitat de la Perola (buit de dades conegut:
  // 2.500 d'inici contra capacitatPerola 1.000). `canviarRecursos` no baixa mai el que ja hi
  // ha, així que eixe excés pot durar tota la nit: el sostre legítim és el més alt dels dos.
  const sostre = Math.max(r.caramelsMax, ctx.dades?.nivell?.inici?.caramels ?? 0);
  if (!finit(r.caramels) || r.caramels < 0 || r.caramels > sostre) {
    if (vigilancies.recursos < 3) vigilancies.recursos++;
    vigilancies.recursosMalament.push(`${etiqueta}: caramels ${r.caramels} (màx ${r.caramelsMax})`);
  }
  if (!finit(r.por) || r.por < 0 || r.por > r.porMax) {
    if (vigilancies.recursos < 3) vigilancies.recursos++;
    vigilancies.recursosMalament.push(`${etiqueta}: por ${r.por} (màx ${r.porMax})`);
  }
  const amplada = ctx.mapa.amplada * C.CASELLA;
  const alcada = ctx.mapa.alcada * C.CASELLA;
  let n = 0;
  for (const e of ctx.entitats.totes()) {
    n++;
    if (!finit(e.x) || !finit(e.z) || e.x < -1 || e.z < -1 || e.x > amplada + 1 || e.z > alcada + 1) {
      if (vigilancies.posicio < 3) vigilancies.posicio++;
      vigilancies.posicioMalament.push(`${etiqueta}: ${e.tipus} a (${e.x}, ${e.z})`);
    }
    if (e.vida !== undefined && (!finit(e.vida) || e.vida < 0)) {
      if (vigilancies.vida < 3) vigilancies.vida++;
      vigilancies.vidaMalament.push(`${etiqueta}: ${e.tipus} vida ${e.vida}`);
    }
  }
  if (n > vigilancies.maxEntitats) vigilancies.maxEntitats = n;
  return n;
}

function vigilanciesNoves() {
  return {
    recursos: 0, posicio: 0, vida: 0, maxEntitats: 0,
    recursosMalament: [], posicioMalament: [], vidaMalament: [],
  };
}

/** Simula una nit sencera vigilant cada mig segon. */
async function nitVigilada(llavor, perfil) {
  const ctx = await preparar(llavor, perfil.nivell);
  const combat = ctx.serveis.obtenir('joc.combat');
  const vidaMax = ctx.dades.equilibri.perola?.vida ?? combat?.vidaPerolaMaxima?.() ?? 1000;
  const bucle = new Bucle(ctx, jugabilitat);
  const finals = [];
  let segonFi = null;
  let hpFi = null;
  // La vida s'ha de llegir ACÍ: la Perola regenera 4/s i mig segon després ja no és 0.
  ctx.bus.on(C.EV.JOC_FI, (d) => {
    if (segonFi === null) {
      segonFi = ctx.estat.temps.segons;
      hpFi = ctx.serveis.obtenir('joc.combat')?.vidaPerola?.() ?? null;
    }
    finals.push(d);
  });
  const errors = [];
  vigilarErrors(ctx, bucle, errors);
  const v = vigilanciesNoves();
  let hpMal = 0;
  let horaAbans = ctx.estat.temps.hora;
  let horesArrere = 0;
  let horesAlt = 0;
  const ticks = Math.round((SEGONS + MARGE) / DT_FIX);
  const inici = performance.now();
  for (let i = 0; i < ticks; i++) {
    try { bucle.tick(DT_FIX); } catch (e) { if (errors.length < 3) errors.push(`${(i * DT_FIX).toFixed(1)} s: ${e?.message}`); }
    encanteris(ctx); // el jugador automàtic de l'escenari: sense ell la defensa no existix
    if (i % 10 === 0) {
      const hp = combat?.vidaPerola?.();
      if (!finit(hp) || hp < 0 || hp > vidaMax + 1) {
        if (hpMal < 3) hpMal++;
      }
      vigilar(ctx, `llavor ${llavor} · ${perfil.nom} · ${(i * DT_FIX).toFixed(1)} s`, v);
      const hora = ctx.estat.temps.hora;
      if (hora < horaAbans) horesArrere++;
      const horaMax = C.HORA_INICI + Math.floor((SEGONS + MARGE) / (C.SEGONS_PER_MINUT_JOC * 60));
      if (!finit(hora) || hora < C.HORA_INICI || hora > horaMax) horesAlt++;
      horaAbans = hora;
    }
    // En el joc real Bucle.pas no continua la simulació després de JOC_FI.
    if (finals.length) { bucle.pas(DT_FIX); break; }
  }
  const ms = performance.now() - inici;
  return {
    llavor, perfil, ctx, finals, segonFi, errors, v, hpMal, horesArrere, horesAlt, ms,
    hp: hpFi ?? combat?.vidaPerola?.(), vidaMax,
    onades: ctx.estat.nivell.onada ?? 0,
    entitats: ctx.entitats.totes().length,
  };
}

process.stdout.write(`\nEstrés de partides · ${llistaLlavors.length} llavors × ${PERFILS.length} perfils · ${SEGONS} s cada nit\n\n`);

const resultats = [];
for (const perfil of PERFILS) {
  for (const llavor of llistaLlavors) {
    const r = await nitVigilada(llavor, perfil);
    resultats.push(r);
    const fi = r.finals[0];
    process.stdout.write(`  llavor ${String(llavor).padStart(2)} · ${perfil.nom.padEnd(16)} `
      + `→ ${String(fi?.resultat ?? 'SENSE FI').padEnd(9)} `
      + `a ${r.segonFi === null ? '   —  ' : `${Math.round(r.segonFi)} s`.padStart(6)} `
      + `· Perola ${Math.max(0, Math.round(r.hp ?? 0)).toString().padStart(4)}/${Math.round(r.vidaMax)} `
      + `· onada ${r.onades} · ${Math.round(r.ms)} ms\n`);
  }
}

process.stdout.write('\n--- 1. Cap excepció en cap partida ---\n');
for (const r of resultats) {
  cert(r.errors.length === 0, `llavor ${r.llavor} (${r.perfil.nom}): ${r.errors.join(' | ')}`);
}

process.stdout.write('\n--- 2. La Perola sempre dins de [0, màxim] ---\n');
cert(resultats.every((r) => r.hpMal === 0), `${resultats.filter((r) => r.hpMal).length} partides amb la vida de la Perola fora de rang`);

process.stdout.write('\n--- 3. Recursos sempre dins de [0, màxim] ---\n');
{
  const dolents = resultats.flatMap((r) => r.v.recursosMalament);
  cert(dolents.length === 0, dolents.slice(0, 3).join(' | ') || 'cap');
}

process.stdout.write('\n--- 4. Cap entitat amb posició o vida impossibles ---\n');
{
  const pos = resultats.flatMap((r) => r.v.posicioMalament);
  const vida = resultats.flatMap((r) => r.v.vidaMalament);
  cert(pos.length === 0, pos.slice(0, 3).join(' | ') || 'cap posició fora del mapa');
  cert(vida.length === 0, vida.slice(0, 3).join(' | ') || 'cap vida negativa ni NaN');
}

process.stdout.write('\n--- 5. El rellotge no va arrere ---\n');
{
  const arrere = resultats.filter((r) => r.horesArrere > 0);
  cert(arrere.length === 0, `${arrere.length} partides amb el rellotge arrere`);
  const alt = resultats.filter((r) => r.horesAlt > 0);
  cert(alt.length === 0, `${alt.length} partides amb hora fora de rang per al límit simulat`);
}

process.stdout.write('\n--- 6. Cada nit acaba una sola volta, i a temps ---\n');
for (const r of resultats) {
  const etiqueta = `llavor ${r.llavor} (${r.perfil.nom})`;
  cert(r.finals.length === 1, `${etiqueta}: ${r.finals.length} finals`);
  cert(r.segonFi !== null && r.segonFi <= SEGONS + MARGE, `${etiqueta}: s'ha acabat a ${r.segonFi} s (límit ${SEGONS + MARGE})`);
  cert(r.finals[0]?.resultat === 'victoria' || r.finals[0]?.resultat === 'derrota', `${etiqueta}: resultat «${r.finals[0]?.resultat}»`);
}

process.stdout.write('\n--- 7. Determinisme: la mateixa llavor, el mateix món ---\n');
{
  const llavor = llistaLlavors[0];
  const a = await nitVigilada(llavor, PERFILS[1]);
  const b = await nitVigilada(llavor, PERFILS[1]);
  const firma = (r) => JSON.stringify({
    fi: r.finals[0] ?? null, segonFi: r.segonFi, hp: Math.round((r.hp ?? 0) * 1000),
    onades: r.onades, entitats: r.entitats,
  });
  cert(firma(a) === firma(b), `la llavor ${llavor} no és reproduïble:\n         ${firma(a)}\n         ${firma(b)}`);
  process.stdout.write(`      firma: ${firma(a)}\n`);
}

process.stdout.write('\n--- 8. Les entitats no es desborden ---\n');
{
  const pitjor = resultats.reduce((m, r) => (r.v.maxEntitats > m ? r.v.maxEntitats : m), 0);
  process.stdout.write(`      màxim d'entitats alhora: ${pitjor}\n`);
  cert(pitjor < 600, `hi ha hagut ${pitjor} entitats alhora: sospita de fuita`);
}

process.stdout.write('\n--- 9. El final és coherent amb el món ---\n');
for (const r of resultats) {
  const f = r.finals[0];
  if (!f) continue;
  const etiqueta = `llavor ${r.llavor} (${r.perfil.nom})`;
  // R19.2: mitjanit no basta; la Fallera ha d'haver arribat a la porta.
  if (f.resultat === 'victoria') {
    cert(r.ctx.estat.temps.hora >= C.HORA_MITJANIT, `${etiqueta}: victòria abans de mitjanit`);
    cert(r.ctx.estat.flags['jugabilitat.falleraDerrotada'] === true,
      `${etiqueta}: victòria sense fuga confirmada de la Fallera`);
    cert(!r.ctx.entitats.perTipus(C.HEROI.FALLERA).some((e) => e.vida > 0 && !e.dades?.fugint),
      `${etiqueta}: victòria amb la Fallera encara activa`);
  }
  if (f.resultat === 'derrota' && f.motiu === 'perola') {
    cert((r.hp ?? 0) <= 0, `${etiqueta}: derrota per la Perola amb ${r.hp} de vida`);
  }
}

process.stdout.write('\n--- 10. Repartiment (mesura, no juí) ---\n');
for (const perfil of PERFILS) {
  const runs = resultats.filter((r) => r.perfil.nom === perfil.nom);
  const vict = runs.filter((r) => r.finals[0]?.resultat === 'victoria').length;
  const mitjana = runs.reduce((a, r) => a + (r.segonFi ?? SEGONS), 0) / runs.length;
  const ms = runs.reduce((a, r) => a + r.ms, 0) / runs.length;
  const hp = runs.map((r) => Math.max(0, Math.round(((r.hp ?? 0) / r.vidaMax) * 100)));
  const intactes = runs.filter((r) => (r.hp ?? 0) >= r.vidaMax - 1).length;
  process.stdout.write(`      ${perfil.nom.padEnd(16)} ${vict}/${runs.length} victòries · `
    + `final mitjà ${Math.round(mitjana)} s · ${Math.round(ms)} ms de CPU per nit\n`);
  process.stdout.write(`      ${''.padEnd(16)} Perola al final: ${hp.join(' %, ')} % · `
    + `intacta en ${intactes}/${runs.length}\n`);
  // Única regla de disseny que s'afirma: sense defensa no es pot guanyar.
  // La resta és mesura: el repartiment entre perfils s'informa, no es juxta ací.
  if (perfil.nivell === 0) cert(vict === 0, `sense defensa s'ha guanyat ${vict} ${vict === 1 ? 'nit' : 'nits'}`);
}

process.stdout.write(`\nRESULTAT: ${correctes} correctes, ${fallades.length} fallades\n`);
if (fallades.length) process.exitCode = 1;
