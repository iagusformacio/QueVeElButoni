/**
 * T3 · recorregut real en navegador de menú → mapa → Morella → tutorial.
 *
 * Servidor: python3 -m http.server 8123 --bind 0.0.0.0
 * Dependències locals (no formen part del repositori):
 *   npm install --no-save --no-package-lock playwright @sparticuz/chromium
 * Execució:
 *   AWS_LAMBDA_JS_RUNTIME=nodejs22.x node joc/proves/t3_flux_tutorial_browser.mjs [http://127.0.0.1:8123] [directori]
 *
 * Les proves Node `tutorial.prova.mjs` i `t3_tutorial_iaia.prova.mjs` comproven
 * la lògica dels set passos i que Valentia, BU i onades només s’expliquen una
 * vegada. Este recorregut comprova la ruta i la presentació que veu una persona,
 * també amb controls tàctils reals.
 */
import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:8123';
const directori = resolve(process.argv[3] || 'tmp/t3-tutorial');
const executablePath = process.env.CHROMIUM_PATH
  || await (await import('@sparticuz/chromium')).default.executablePath();
const urlMenu = new URL('/joc/index.html?debug&tactil=1', base).href;

await mkdir(directori, { recursive: true });
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});

const errors = [];
const captures = [];

/** @param {import('playwright').Page} page @param {string} nom @param {string} selector */
async function capturar(page, nom, selector) {
  const fitxer = join(directori, nom);
  const locator = page.locator(selector);
  await locator.waitFor({ state: 'visible', timeout: 30000 });
  await locator.screenshot({ path: fitxer, type: 'jpeg', quality: 75, animations: 'disabled', timeout: 60000 });
  const mida = (await stat(fitxer)).size;
  assert.ok(mida > 1000 && mida < 5 * 1024 * 1024, `captura invàlida: ${nom} (${mida} bytes)`);
  captures.push({ nom, fitxer, bytes: mida });
}

try {
  const context = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.on('pageerror', (err) => errors.push(`JS: ${err.message}`));
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(`HTTP ${res.status()}: ${res.url()}`);
  });
  page.on('requestfailed', (req) => errors.push(`xarxa: ${req.url()}: ${req.failure()?.errorText}`));

  // 1. El menú ofereix la guia completa, amb els set passos abans de començar.
  await page.goto(urlMenu, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.getByRole('button', { name: 'Com es juga', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('.fets-tut-ajuda-llista li').length === 7, null, { timeout: 30000 });
  const guia = await page.locator('#fets-pantalla').innerText();
  assert.match(guia, /caramels/i, 'la guia inicial ha d’explicar els caramels');
  assert.match(guia, /Crida un Butoni/i, 'la guia inicial ha d’explicar l’encanteri');
  assert.match(guia, /Perola/i, 'la guia inicial ha d’explicar la defensa');
  await capturar(page, '01-guia-mobil.jpg', '#fets-pantalla');

  // 2. Des del menú es pot arribar al mapa sense que els pobles es tapen.
  await page.goto(urlMenu, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.getByRole('button', { name: 'Tria un poble', exact: true }).click();
  await page.locator('.fets-mapa').waitFor({ state: 'visible', timeout: 30000 });
  const mapa = await page.evaluate(() => [...document.querySelectorAll('.fets-mapa-poble')].map((el) => {
    const r = el.getBoundingClientRect();
    const damunt = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button');
    return { id: el.dataset.nivell, esquerra: el.style.left, dalt: el.style.top, damunt: damunt?.dataset?.nivell ?? null };
  }));
  assert.deepEqual(mapa.map((p) => p.id), ['morella', 'peniscola', 'castello', 'vilareal']);
  assert.equal(new Set(mapa.map((p) => `${p.esquerra},${p.dalt}`)).size, 4, 'els pobles no poden compartir punt');
  for (const poble of mapa) assert.equal(poble.damunt, poble.id, `${poble.id} queda tapat per un altre poble`);
  await capturar(page, '02-mapa-mobil.jpg', '#fets-pantalla');

  // 3. El poble obert porta al primer nivell real i, després de la intro, al
  // primer objectiu de la Iaia. No se simula la tria amb una crida privada.
  await page.getByRole('button', { name: 'Morella · el Sexenni', exact: true }).click();
  await page.waitForURL(/nivell=morella.*jugar|jugar.*nivell=morella/, { timeout: 30000 });
  const saltarIntro = page.locator('#intro_v13 .iv-saltar, #intro_b17 .ib_salta').first();
  await saltarIntro.waitFor({ state: 'visible', timeout: 90000 });
  await saltarIntro.click();
  await page.waitForFunction(() => {
    const tutorial = window.joc?.serveis?.obtenir?.('joc.tutorial')?.estat?.();
    return window.joc?.estat?.nivell?.fase === 'joc' && tutorial?.actiu && tutorial?.id === 'cavar';
  }, null, { timeout: 120000 });
  const inici = await page.evaluate(() => {
    const tutorial = window.joc.serveis.obtenir('joc.tutorial').estat();
    const controls = [...document.querySelectorAll('#fets-tactil button')]
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => ({ ample: r.width, alt: r.height }));
    return { tutorial, controls, objectiu: document.querySelector('#fets-tut-objectiu')?.innerText ?? '' };
  });
  assert.equal(inici.tutorial.total, 7, 'la Iaia ha de guiar en set passos');
  assert.equal(inici.tutorial.index, 0);
  assert.equal(inici.tutorial.id, 'cavar');
  assert.equal(inici.tutorial.congelat, true, 'el primer objectiu ha de donar temps per aprendre');
  assert.match(inici.objectiu, /Cava una casella de roca/i);
  assert.ok(inici.controls.length >= 8, 'falten controls tàctils');
  for (const control of inici.controls) {
    assert.ok(control.ample >= 44 && control.alt >= 44, `control tàctil massa menut: ${control.ample}×${control.alt}`);
  }
  await capturar(page, '03-primer-objectiu-mobil.jpg', '#fets-tut-objectiu');

  assert.deepEqual(errors, [], `errors de navegador: ${errors.join(' | ')}`);
  const resum = { base, ruta: ['menu', 'ajuda', 'mapa', 'morella', 'tutorial:cavar'], mapa, inici, captures };
  await writeFile(join(directori, 'resultats.json'), `${JSON.stringify(resum, null, 2)}\n`);
  console.log(JSON.stringify(resum, null, 2));
  await context.close();
} finally {
  await browser.close();
}
