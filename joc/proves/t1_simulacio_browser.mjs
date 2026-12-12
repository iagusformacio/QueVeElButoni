/**
 * T1 · simulació assistida en navegador, no substituïx un playtest amb controls.
 *
 * Arranca un nivell amb ?debug, salta el tutorial prement el botó, construïx
 * fins a quatre caselles de cau mitjançant el servei de construcció i deixa
 * avançar els ticks reals de joc. Tanca per servei les targetes de primera
 * vegada per a no deixar el calendari congelat. No força onades ni resultats.
 *
 * node servidor.mjs
 * node joc/proves/t1_simulacio_browser.mjs [nivell] [base] [directori]
 * Dependències i CHROMIUM_PATH: vegeu t1_entrada_browser.mjs.
 */
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
const nivell = process.argv[2] || 'morella';
if (!['micalet', 'morella', 'peniscola', 'castello', 'vilareal'].includes(nivell)) throw new Error('Nivell desconegut');
const base = process.argv[3] || 'http://127.0.0.1:8123';
const directori = process.argv[4] || 'tmp/t1-simulacio';
await fs.mkdir(directori, { recursive: true });
const executablePath = process.env.CHROMIUM_PATH || await (await import('@sparticuz/chromium')).default.executablePath();
const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const errors = [];
const resultat = { nivell, errors, metode: 'ticks de depuració, construcció i tancament de targetes per servei' };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
  page.on('pageerror', (e) => errors.push(`JS: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`consola: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  page.on('requestfailed', (r) => errors.push(`xarxa: ${r.url()}: ${r.failure()?.errorText}`));
  await page.goto(`${base}/joc/index.html?debug&qualitat=baixa&nivell=${nivell}&jugar&repetir=1&llavor=7`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => window.joc?.estat?.nivell?.fase === 'joc', null, { timeout: 90000 });
  const saltar = page.locator('#fets-tut-objectiu button[data-accio="saltar"]');
  // Vila-real pot obrir immediatament una targeta de presentació damunt del tutorial.
  const tancarPresentacio = page.locator('#fets-targeta .fets-targeta__creu');
  await Promise.race([
    saltar.waitFor({ state: 'visible', timeout: 30000 }),
    tancarPresentacio.waitFor({ state: 'visible', timeout: 30000 }),
  ]);
  if (await tancarPresentacio.isVisible()) await tancarPresentacio.click();
  await saltar.waitFor({ state: 'visible', timeout: 30000 });
  if (await tancarPresentacio.isVisible()) await tancarPresentacio.click();
  await saltar.click();
  resultat.simulacio = await page.evaluate(async () => {
    const ctx = window.joc;
    const bucle = ctx.bucle;
    bucle.aturar();
    const fets = [];
    ctx.bus.on(ctx.C.EV.ONADA_INICI, (d) => fets.push({ tipus: 'onada', num: d.num, segons: ctx.estat.temps.segons }));
    ctx.bus.on(ctx.C.EV.JOC_FI, (d) => fets.push({ tipus: 'fi', resultat: d.resultat, segons: ctx.estat.temps.segons }));
    const construccio = ctx.serveis.obtenir('joc.construccio');
    const construides = [];
    for (let z = 0; z < ctx.mapa.alcada && construides.length < 4; z++) {
      for (let x = 0; x < ctx.mapa.amplada && construides.length < 4; x++) {
        if (construccio.potConstruir('sala', ctx.C.SALA.CAU, x, z).ok
          && construccio.construir('sala', ctx.C.SALA.CAU, x, z)) construides.push({ x, z });
      }
    }
    let ticks = 0;
    // Límit de 800 segons simulats. No es lleva cap invasor ni es força la fi.
    while (ticks < 16000 && ctx.estat.nivell.fase === 'joc') {
      bucle.tick(0.05);
      ticks++;
      const targetes = ctx.serveis.obtenir('ui.targetes');
      if (targetes?.estaOberta?.()) {
        fets.push({ tipus: 'tanca_targeta', segons: ctx.estat.temps.segons });
        targetes.tancar();
      }
      if (ticks % 1000 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    }
    return { construides, ticks, segons: ctx.estat.temps.segons, fase: ctx.estat.nivell.fase, fets };
  });
  if (!resultat.simulacio.construides.length) errors.push('No s’ha construït cap casella');
  if (resultat.simulacio.fase === 'joc') errors.push('Límit de simulació sense arribar al final');
  if (resultat.simulacio.fase !== 'joc') {
    resultat.textFinal = await page.locator('#fets-pantalla').innerText();
    await page.screenshot({ path: path.join(directori, `${nivell}-final.png`), timeout: 60000, animations: 'disabled' });
  }
} catch (e) {
  errors.push(`prova: ${e.message}`);
} finally {
  await browser.close();
  await fs.writeFile(path.join(directori, `${nivell}.json`), JSON.stringify(resultat, null, 2));
}
console.log(JSON.stringify(resultat, null, 2));
if (errors.length) process.exitCode = 1;
