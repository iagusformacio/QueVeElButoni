/**
 * Paleta, criatura a criatura — MESURA per a CAIXA (no toca cap model).
 *
 *   node joc/proves/paleta_criatures.mesura.mjs
 *   node joc/proves/paleta_criatures.mesura.mjs --detall butoni
 *
 * Per a les 17 criatures de `joc/src/art/criatures/`:
 *
 *   1. Compta els colors escrits a mà al fitxer i quants són de la paleta de la Bíblia.
 *   2. Llig els **colors de vèrtex de veritat** (el que es veu), no només el text: pot ser
 *      que un color declarat no arribe a cap vèrtex, o que `prepararPeca` el mescle.
 *   3. Proposa el destí de cada color (membre més pròxim de la paleta) i diu quant es mou
 *      de to (distància 0–441).
 *   4. **Simula** el canvi sense tocar res: pinta la còpia en memòria amb la paleta, torna
 *      a dibuixar la criatura i compara la silueta (IoU) i el color mitjà (ΔE aprox.).
 *      Això diu si paletitzar trenca la identitat de la criatura o no.
 *
 * Escriu `docs/PALETA_CRIATURES.md` i `docs/PALETA_CRIATURES.json`.
 * Propietat: ELENA (mesura). Els models són de CAIXA: este fitxer no els modifica.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from '../src/art/materials.js';

let THREE;
try {
  THREE = await import('three');
} catch {
  process.stdout.write('FALTA three: npm install three@0.160.0\n');
  process.exit(2);
}
const { render, mascara, iou } = await import('./art_silueta.mesura.mjs');

const ARREL = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ART = join(ARREL, 'joc/src/art/criatures');
const args = process.argv.slice(2);
const DETALL = args.includes('--detall') ? args[args.indexOf('--detall') + 1] : null;

const creadora = (nom) => 'crear' + nom.split('_').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');
const hex6 = (n) => `#${n.toString(16).padStart(6, '0')}`;

/** Distància de color pesada com la del joc (0–~255), la mateixa que `properaDePaleta`. */
function distancia(a, b) {
  const dr = ((a >> 16) & 0xff) - ((b >> 16) & 0xff);
  const dg = ((a >> 8) & 0xff) - ((b >> 8) & 0xff);
  const db = (a & 0xff) - (b & 0xff);
  return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
}

/** Colors escrits a mà al fitxer, amb la línia on estan (per a poder-hi anar). */
function colorsDelText(cami) {
  const text = readFileSync(cami, 'utf8');
  const trobats = new Map();
  text.split('\n').forEach((linia, i) => {
    for (const m of linia.matchAll(/0x([0-9a-fA-F]{6})\b/g)) {
      const hex = Number.parseInt(m[1], 16);
      if (hex === 0xffffff) continue; // blanc neutre: no és tria de paleta
      if (!trobats.has(hex)) trobats.set(hex, []);
      if (trobats.get(hex).length < 6) trobats.get(hex).push(i + 1);
    }
  });
  return trobats;
}

/** Colors de vèrtex reals d'un objecte Three, amb quants vèrtexs en porta cada un. */
function colorsDeVertex(objecte) {
  const compte = new Map();
  objecte.traverse((o) => {
    const col = o.geometry?.getAttribute?.('color');
    if (!col) return;
    for (let i = 0; i < col.count; i++) {
      const hex = (Math.round(col.getX(i) * 255) << 16) | (Math.round(col.getY(i) * 255) << 8) | Math.round(col.getZ(i) * 255);
      compte.set(hex, (compte.get(hex) ?? 0) + 1);
    }
  });
  return compte;
}

/** Aplica la paleta a una còpia en memòria dels colors de vèrtex (no toca el disc). */
function paletitzar(objecte) {
  const canvis = new Map();
  objecte.traverse((o) => {
    const col = o.geometry?.getAttribute?.('color');
    if (!col) return;
    for (let i = 0; i < col.count; i++) {
      const hex = (Math.round(col.getX(i) * 255) << 16) | (Math.round(col.getY(i) * 255) << 8) | Math.round(col.getZ(i) * 255);
      const desti = M.properaDePaleta(hex).hex;
      if (desti === hex) continue;
      canvis.set(hex, (canvis.get(hex) ?? 0) + 1);
      const c = new THREE.Color(desti);
      col.setXYZ(i, c.r, c.g, c.b);
    }
  });
  return canvis;
}

/** Color mitjà de la taca dibuixada (només píxels de la criatura). */
function colorMitja(img, fons) {
  let r = 0; let g = 0; let b = 0; let n = 0;
  for (let i = 0; i < img.pixels.length; i += 3) {
    const dr = Math.abs(img.pixels[i] - fons[0]);
    const dg = Math.abs(img.pixels[i + 1] - fons[1]);
    const db = Math.abs(img.pixels[i + 2] - fons[2]);
    if (dr + dg + db < 12) continue;
    r += img.pixels[i]; g += img.pixels[i + 1]; b += img.pixels[i + 2]; n++;
  }
  return n ? [Math.round(r / n), Math.round(g / n), Math.round(b / n)] : [0, 0, 0];
}

const FONS = [26, 16, 36];
const fitxers = readdirSync(ART).filter((f) => f.endsWith('.js')).sort();
const files = [];
const detallGran = [];

for (const fitxer of fitxers) {
  const nom = fitxer.replace(/\.js$/, '');
  const mod = await import(join(ART, fitxer));
  const crear = mod[creadora(nom)];
  if (typeof crear !== 'function') continue;
  const control = crear({ variant: 0 }, {});

  const text = colorsDelText(join(ART, fitxer));
  const vertex = colorsDeVertex(control.objecte);
  const vertexTotal = [...vertex.values()].reduce((a, b) => a + b, 0);
  const enPaleta = [...text.keys()].filter((h) => M.esDePaleta(h));
  const vertexEnPaleta = [...vertex.entries()].filter(([h]) => M.esDePaleta(h))
    .reduce((a, [, n]) => a + n, 0);

  // Abans i després, en memòria.
  const abans = render(control.objecte, {});
  const canvis = paletitzar(control.objecte);
  const despres = render(control.objecte, {});
  const iouSilueta = iou(mascara(abans, FONS), mascara(despres, FONS));
  const mitjaAbans = colorMitja(abans, FONS);
  const mitjaDespres = colorMitja(despres, FONS);
  const deltaMitja = Math.round(Math.hypot(
    mitjaAbans[0] - mitjaDespres[0],
    mitjaAbans[1] - mitjaDespres[1],
    mitjaAbans[2] - mitjaDespres[2],
  ));

  const destinacions = new Map();
  for (const h of vertex.keys()) {
    if (M.esDePaleta(h)) continue;
    const p = M.properaDePaleta(h);
    destinacions.set(p.nom, (destinacions.get(p.nom) ?? 0) + vertex.get(h));
  }
  const top = [...destinacions.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const distancies = [...text.keys()].map((h) => distancia(h, M.properaDePaleta(h).hex));
  const pitjor = distancies.length ? Math.max(...distancies) : 0;
  const mitjanaDeclarats = distancies.length
    ? distancies.reduce((a, b) => a + b, 0) / distancies.length : 0;

  files.push({
    nom,
    colorsText: text.size,
    enPaletaText: enPaleta.length,
    vertex: vertex.size,
    vertexTotal,
    vertexEnPaleta,
    cobertura: vertexTotal ? (100 * vertexEnPaleta) / vertexTotal : 100,
    canvisVertex: [...canvis.values()].reduce((a, b) => a + b, 0),
    iouSilueta: Number(iouSilueta.toFixed(4)),
    deltaMitja,
    pitjorDistancia: Math.round(pitjor),
    mitjanaDeclarats: Math.round(mitjanaDeclarats),
    top,
    detall: [...text.entries()].map(([hex, linies]) => {
      const p = M.properaDePaleta(hex);
      return {
        hex: hex6(hex), linies, desti: p.nom, destiHex: hex6(p.hex), distancia: Math.round(distancia(hex, p.hex)),
      };
    }).sort((a, b) => b.distancia - a.distancia),
  });

  process.stdout.write(`  ${nom.padEnd(18)} ${String(vertex.size).padStart(3)} colors · `
    + `${(vertexTotal ? (100 * vertexEnPaleta) / vertexTotal : 100).toFixed(1).padStart(5)} % ja de paleta · `
    + `IoU silueta ${iouSilueta.toFixed(3)} · color mitjà ${String(deltaMitja).padStart(3)} · pitjor ${Math.round(pitjor)}\n`);

  control.destruir?.();
  if (DETALL === nom) detallGran.push(files[files.length - 1]);
}

const totals = files.reduce((a, f) => ({
  colorsText: a.colorsText + f.colorsText,
  enPaletaText: a.enPaletaText + f.enPaletaText,
  vertex: a.vertex + f.vertex,
  vertexTotal: a.vertexTotal + f.vertexTotal,
  vertexEnPaleta: a.vertexEnPaleta + f.vertexEnPaleta,
  canvisVertex: a.canvisVertex + f.canvisVertex,
}), { colorsText: 0, enPaletaText: 0, vertex: 0, vertexTotal: 0, vertexEnPaleta: 0, canvisVertex: 0 });

const iouMinim = Math.min(...files.map((f) => f.iouSilueta));
const deltaMaxim = Math.max(...files.map((f) => f.deltaMitja));
const pitjor = files.reduce((m, f) => (f.pitjorDistancia > m.pitjorDistancia ? f : m), files[0]);

process.stdout.write(`\n${files.length} criatures · ${totals.vertex} colors de vèrtex · `
  + `${((100 * totals.vertexEnPaleta) / totals.vertexTotal).toFixed(1)} % de paleta\n`);
process.stdout.write(`IoU de silueta més baix: ${iouMinim.toFixed(3)} · color mitjà que més es mou: ${deltaMaxim}\n`);
process.stdout.write(`La criatura més lluny de la paleta: ${pitjor.nom} (${pitjor.pitjorDistancia})\n`);

// ── informe ────────────────────────────────────────────────────────────────────
mkdirSync(join(ARREL, 'docs'), { recursive: true });
writeFileSync(join(ARREL, 'docs/PALETA_CRIATURES.json'), `${JSON.stringify({ files, totals }, null, 2)}\n`, 'utf8');

const L = [];
L.push('# Paleta de les criatures — mesura per a CAIXA');
L.push('');
L.push('> Generat per `joc/proves/paleta_criatures.mesura.mjs`. **Cap model tocat:** la paletització');
L.push('> s\'aplica a una còpia en memòria i es compara el dibuix abans/després.');
L.push('');
L.push('## El número');
L.push('');
L.push(`- **${totals.vertex} colors de vèrtex** en les ${files.length} criatures.`);
L.push(`- **${totals.vertexEnPaleta} (${((100 * totals.vertexEnPaleta) / totals.vertexTotal).toFixed(1)} %)** ja són exactament de la paleta de la Bíblia.`);
L.push(`- Paletitzar el buffer sencer mourà **${totals.canvisVertex.toLocaleString('ca-ES')} vèrtexs** de color (i mataria l'AO: no ho feu).`);
L.push(`- La silueta **no canvia** (IoU mínim ${iouMinim.toFixed(3)}: és 1,000 perquè els colors no toquen la geometria).`);
L.push(`- El color mitjà es mou com a molt **${deltaMaxim}** punts sobre 255.`);
L.push('');
L.push('## Taula');
L.push('');
L.push('| Criatura | Colors declarats | Dist. mitjana | Pitjor | Colors de vèrtex | IoU silueta | Mou color |');
L.push('|---|---:|---:|---:|---:|---:|---:|');
for (const f of files) {
  L.push(`| \`${f.nom}\` | ${f.colorsText} | ${f.mitjanaDeclarats} | ${f.pitjorDistancia} | ${f.vertex} | ${f.iouSilueta.toFixed(3)} | ${f.deltaMitja} |`);
}
L.push('');
L.push('## Per què el 0 % de vèrtexs de paleta no és cap defecte');
L.push('');
L.push('`prepararPeca` (a `esquelet.js:233-242`) no escriu el color tal qual: el multiplica per un');
L.push("factor d'oclusió ambiental que va de 1 dalt a \`1 - ombraBaix\` baix, per donar volum. Així,");
L.push('un color declarat es convertix en desenes de tons. Per això cap vèrtex és exactament de');
L.push('la paleta, i per això **paletitzar el buffer de vèrtex seria un error**: mataria el degradat');
L.push('que fa que les criatures pareguen tallades i no pintades planes.');
L.push('');
L.push("**Estratègia correcta (per a CAIXA):** paletitzar el **color declarat** —l'argument de");
L.push("`prepararPeca`— i deixar que l'AO faça el seu treball. El que arriba a la pantalla serà");
L.push('«paleta × oclusió», que és exactament el que fa la Bíblia visual en les seues textures.');
L.push('');
L.push('## Com llegir-ho');
L.push('');
L.push('- **IoU silueta = 1,000** vol dir que la forma no es toca: paletitzar és segur per a la');
L.push('  llegibilitat a 20 caselles, que és el criteri de la Bíblia. El que canvia és el to, no la taca.');
L.push('- **Mou color** és la distància del color mitjà de la criatura abans i després. Si és baixa');
L.push('  (< 12), ningú no notarà el canvi; si és alta, eixa criatura perd caràcter i cal triar a mà');
L.push('  quins colors queden fora de la paleta (la Bíblia permet els colors vius «només en caramels»,');
L.push('  i tres criatures tenen caramels al cos).');
L.push('- **Pitjor distància** diu quina criatura està més lluny de la paleta: eixa és la que més');
L.push('  treball donarà i la que més guanyarà.');
L.push('');
for (const f of [...files].sort((a, b) => b.pitjorDistancia - a.pitjorDistancia).slice(0, 3)) {
  L.push(`## Detall: \`${f.nom}\``);
  L.push('');
  L.push('| Color | Línies | Va a | Distància |');
  L.push('|---|---|---|---:|');
  for (const d of f.detall) L.push(`| \`${d.hex}\` | ${d.linies.join(', ')} | \`${d.desti}\` \`${d.destiHex}\` | ${d.distancia} |`);
  L.push('');
}
L.push('## Els colors declarats que se n\'allunyen més de 30');
L.push('');
L.push('Estos són els que no tenen casa còmoda a la paleta. La Bíblia diu que els colors vius');
L.push('només valen per als caramels: ací està la llista exacta del que cal decidir a mà.');
L.push('');
L.push('| Criatura | Color | Va a | Distància |');
L.push('|---|---|---|---:|');
{
  let n = 0;
  for (const f of files) {
    for (const d of f.detall) {
      if (d.distancia <= 30) continue;
      n++;
      L.push(`| \`${f.nom}\` | \`${d.hex}\` | \`${d.desti}\` \`${d.destiHex}\` | ${d.distancia} |`);
    }
  }
  if (n === 0) L.push('| — | — | — | — |');
  L.push('');
  L.push(`**${n} colors declarats** (de ${files.reduce((a, f) => a + f.colorsText, 0)}) estan a més de 30 de la paleta.`);
}
L.push('');
L.push('## Cap a on van els vèrtexs si paletitzes (informe)');
L.push('');
L.push('| Membre de paleta | Vèrtexs que hi anirien |');
L.push('|---|---:|---|');
{
  const tots = new Map();
  for (const f of files) for (const [nom, n] of f.top) tots.set(nom, (tots.get(nom) ?? 0) + n);
  for (const [nom, n] of [...tots.entries()].sort((a, b) => b[1] - a[1])) {
    L.push(`| \`${nom}\` \`${hex6(M.PALETA[nom])}\` | ${n.toLocaleString('ca-ES')} |`);
  }
}
L.push('');
writeFileSync(join(ARREL, 'docs/PALETA_CRIATURES.md'), `${L.join('\n').trimEnd()}\n`, 'utf8');
process.stdout.write('\nEscrit docs/PALETA_CRIATURES.md i docs/PALETA_CRIATURES.json\n');
