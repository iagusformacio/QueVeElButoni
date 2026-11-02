/**
 * M-05j · el coure del joc no tenia res a reflectir.
 *
 * `metalls_rics.js` posa `metalness: 1` al coure i `envMapIntensity: 2.10` amb el
 * comentari «sense reflexos el coure viu es veu negre» — però al joc (`src/`) no
 * hi ha `scene.environment` enlloc (només el posen les fitxes HTML). Un metall
 * sense entorn no té res a reflectir.
 *
 *   1 · `entornRic()` fa una textura equirectangular del tamany demanat,
 *   2 · amb el mapping equirectangular (el que espera three per a un envMap),
 *   3 · amb un cel fosc, un caliu i un sòl: llum, no un color pla,
 *   4 · càlida (R > G > B) i dins d'un rang LDR raonable,
 *   5 · amb un punt brillant i un de fosc: hi ha marge per a vore reflexos,
 *   6 · es comparteix (una sola textura per a tots els materials),
 *   7 · el cablejat: el material ric la rep i `aplicarMetalls` la copia a la malla sencera,
 *   8 · res més no canvia: el descriptor del coure seguix igual (metalness 1, roughness),
 *   9 · al joc no hi ha cap `scene.environment` (el motiu del pedaç).
 *
 * Ús: node m05j_entorn_metalls.prova.mjs --arrel <carpeta joc> [--paquet <carpeta M05j>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const proves = [];
const comprova = (nom, ok, detall = '') => proves.push({ nom, ok: !!ok, detall });

const args = process.argv.slice(2);
const opt = (nom, def) => (args.includes(nom) ? path.resolve(args[args.indexOf(nom) + 1]) : def);
const arrel = opt('--arrel', process.cwd());
const paquet = opt('--paquet', path.join(process.cwd(), 'M05j'));

register(pathToFileURL(path.join(arrel, 'proves', '_resol_three.mjs')).href, import.meta.url);
const THREE = await import('three');
const modul = await import(pathToFileURL(path.join(arrel, 'src', 'art', 'metalls_rics.js')).href);

const entorn = modul.entornRic(THREE);
const img = entorn?.image ?? {};
const dades = img.data ?? new Uint8Array();

/* ── 1 · tamany ─────────────────────────────────────────────────────────── */
comprova('1 · entornRic() fa una textura equirectangular menuda',
  img.width === 64 && img.height === 32 && dades.length === 64 * 32 * 4,
  `${img.width}×${img.height} · ${dades.length} bytes`);

/* ── 2 · mapping ────────────────────────────────────────────────────────── */
comprova('2 · mapping equirectangular (el que espera un envMap)',
  entorn?.mapping === THREE.EquirectangularReflectionMapping,
  `mapping ${entorn?.mapping} · esperat ${THREE.EquirectangularReflectionMapping}`);

/* ── 3-5 · contingut ────────────────────────────────────────────────────── */
const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const files = [];
for (let y = 0; y < img.height; y++) {
  let sumaLlum = 0, sr = 0, sg = 0, sb = 0;
  for (let x = 0; x < img.width; x++) {
    const i = (y * img.width + x) * 4;
    sumaLlum += lum(dades[i], dades[i + 1], dades[i + 2]);
    sr += dades[i]; sg += dades[i + 1]; sb += dades[i + 2];
  }
  files.push({ lum: sumaLlum / img.width, r: sr, g: sg, b: sb });
}
const mitjana = files.reduce((a, f) => a + f.lum, 0) / files.length;
const sostre = files.slice(0, 8).reduce((a, f) => a + f.lum, 0) / 8;
const sol = files.slice(-8).reduce((a, f) => a + f.lum, 0) / 8;
// El punt de llum és menut: es mira píxel a píxel, no la mitjana de la fila.
let maxLum = 0, minLum = 1;
for (let i = 0; i < dades.length; i += 4) {
  const l = lum(dades[i], dades[i + 1], dades[i + 2]);
  if (l > maxLum) maxLum = l;
  if (l < minLum) minLum = l;
}
comprova('3 · cel fosc, caliu al mig i sòl fosc (no és un color pla)',
  mitjana > 0.02 && mitjana < 0.35 && Math.max(...files.map((f) => f.lum)) > 1.6 * mitjana
    && Math.min(...files.map((f) => f.lum)) < mitjana,
  `mitjana ${mitjana.toFixed(3)} · pitjor fila ${Math.max(...files.map((f) => f.lum)).toFixed(3)} · `
  + `fosca ${Math.min(...files.map((f) => f.lum)).toFixed(3)}`);

const total = files.reduce((a, f) => ({ r: a.r + f.r, g: a.g + f.g, b: a.b + f.b }), { r: 0, g: 0, b: 0 });
comprova('4 · entorn càlid (R > G > B) i dins de LDR',
  total.r > total.g && total.g > total.b && maxLum > 0.15,
  `R ${Math.round(total.r / (img.width * img.height))} > G ${Math.round(total.g / (img.width * img.height))} > B ${Math.round(total.b / (img.width * img.height))} · màxim ${maxLum.toFixed(2)}`);

comprova('5 · hi ha un punt brillant (la llum de la sala) i un de fosc',
  maxLum >= 0.75 && minLum <= 0.08,
  `màxim ${maxLum.toFixed(2)} · mínim ${minLum.toFixed(2)} · sostre ${sostre.toFixed(3)} · sòl ${sol.toFixed(3)}`);

/* ── 6 · memòria cau ────────────────────────────────────────────────────── */
comprova('6 · una sola textura per a tots els materials (memòria cau)', modul.entornRic(THREE) === entorn,
  modul.entornRic(THREE) === entorn ? 'mateixa instància' : 'instàncies distintes');

/* ── 7 · cablejat ───────────────────────────────────────────────────────── */
const font = fs.readFileSync(path.join(arrel, 'src', 'art', 'metalls_rics.js'), 'utf8');
const enMaterial = /const entorn = entornRic\(THREE\);[\s\S]{0,260}?mat\.envMap = entorn;/.test(font);
const enMalla = /mat\.envMap = ric\.envMap;/.test(font);
comprova('7 · el material ric el rep i aplicarMetalls el copia a la malla sencera',
  enMaterial && enMalla, `material ${enMaterial} · malla ${enMalla}`);

/* ── 8 · el descriptor no canvia ────────────────────────────────────────── */
comprova('8 · el descriptor del coure seguix igual (metalness 1, roughness 0.42)',
  modul.MATERIALS.coure.metalness === 1 && modul.MATERIALS.coure.roughness === 0.42,
  `metalness ${modul.MATERIALS.coure.metalness} · roughness ${modul.MATERIALS.coure.roughness}`);

/* ── 9 · el motiu ───────────────────────────────────────────────────────── */
const joc = await import(pathToFileURL(path.join(arrel, 'src', 'nucli', 'contracte.js')).href).then(() => true).catch(() => false);
const ambEntorn = fs.readdirSync(path.join(arrel, 'src'), { recursive: true })
  .filter((f) => String(f).endsWith('.js'))
  .filter((f) => /scene\.environment\s*=/.test(fs.readFileSync(path.join(arrel, 'src', String(f)), 'utf8')));
comprova('9 · cap escena del joc posa scene.environment (per això calia el pedaç)',
  joc && ambEntorn.length === 0, `${ambEntorn.length} fitxers amb scene.environment`);


comprova('10 · filtre lineal i sense mipmaps (si no, el reflex ix a blocs de 64×32)',
  entorn.minFilter === THREE.LinearFilter && entorn.magFilter === THREE.LinearFilter
    && entorn.generateMipmaps === false,
  `min ${entorn.minFilter} · mag ${entorn.magFilter} · mipmaps ${entorn.generateMipmaps}`);

comprova('11 · wrapS repetit (la longitud 0 i la de 2π són la mateixa ratlla)',
  entorn.wrapS === THREE.RepeatWrapping, `wrapS ${entorn.wrapS} · esperat ${THREE.RepeatWrapping}`);

/* ── resultat ───────────────────────────────────────────────────────────── */
for (const p of proves) console.log(`${p.ok ? '✔' : '✘'} ${p.nom}${p.detall ? ` · ${p.detall}` : ''}`);
const ok = proves.filter((p) => p.ok).length;
console.log(`\n${ok}/${proves.length}`);
process.exit(ok === proves.length ? 0 : 1);
