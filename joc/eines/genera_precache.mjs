#!/usr/bin/env node
/**
 * Regenera `joc/precache.js`, la llista que el service worker descarrega quan
 * s'instal·la. No és un manifest de compilació: el joc servix fitxers directes,
 * per tant convé mantindre la llista explícita i comprovable en Git.
 *
 *   node joc/eines/genera_precache.mjs
 */
import { existsSync } from 'node:fs';
import { readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

const arrel = dirname(dirname(fileURLToPath(import.meta.url)));
const relatiu = (ruta) => `./${relative(arrel, ruta).replaceAll('\\', '/')}`;

async function fitxers(ruta, filtre = () => true) {
  const eixida = [];
  for (const entrada of await readdir(ruta, { withFileTypes: true })) {
    const complet = join(ruta, entrada.name);
    if (entrada.isDirectory()) eixida.push(...await fitxers(complet, filtre));
    else if (entrada.isFile() && filtre(complet)) eixida.push(relatiu(complet));
  }
  return eixida;
}

const codi = [
  './', './index.html', './manifest.webmanifest', './precache.js',
  ...await fitxers(join(arrel, 'src'), (f) => /\.(?:js|css)$/.test(f)),
  ...await fitxers(join(arrel, 'dades'), (f) => f.endsWith('.json')),
  ...await fitxers(join(arrel, 'vendor'), (f) => !f.endsWith('/LICENSE')),
].sort();
const recursosBase = await fitxers(join(arrel, 'recursos'));
const recursosV1 = existsSync(join(arrel, 'recursos_v1')) ? await fitxers(join(arrel, 'recursos_v1')) : [];
const recursosArt = existsSync(join(arrel, 'src', 'art'))
  ? await fitxers(join(arrel, 'src', 'art'), (f) => /\.(?:webp|png|jpg|jpeg|glb|gltf)$/i.test(f))
  : [];
const recursos = [...new Set([...recursosBase, ...recursosV1, ...recursosArt])].sort();

const llista = (nom, valors) => `self.${nom} = Object.freeze([\n${valors.map((v) => `  ${JSON.stringify(v)},`).join('\n')}\n]);`;
const contingut = `/**\n * Precache generada amb \`node joc/eines/genera_precache.mjs\`.\n * No l'edites a mà: és el manifest offline de tots els fitxers de joc.\n */\n${llista('BUTONI_PRECACHE_ESTATIC', codi)}\n\n${llista('BUTONI_PRECACHE_RECURSOS', recursos)}\n`;
await writeFile(join(arrel, 'precache.js'), contingut);
process.stdout.write(`precache.js: ${codi.length} fitxers estàtics i ${recursos.length} recursos.\n`);
