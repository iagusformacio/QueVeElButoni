/** Diagnòstic parcial T1: entrada i captura; NO prova les onades ni els finals.
 * Servidor: node servidor.mjs
 * Dependències locals: npm install --no-save --no-package-lock playwright @sparticuz/chromium
 * Execució: node joc/proves/t1_entrada_browser.mjs [http://127.0.0.1:8123] [directori]
 * CHROMIUM_PATH permet emprar una instal·lació de Chromium existent.
 */
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
const base = process.argv[2] || 'http://127.0.0.1:8123';
const directori = process.argv[3] || 'tmp/t1-entrada';
await fs.mkdir(directori, { recursive: true });
const executablePath = process.env.CHROMIUM_PATH || await (await import('@sparticuz/chromium')).default.executablePath();
const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const resultats = [];
try {
  for (const nivell of ['micalet', 'morella', 'peniscola', 'castello', 'vilareal']) {
    for (const [width, height] of [[1880, 864], [1280, 720], [412, 915]]) {
      const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(`JS: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(`consola: ${m.text()}`); });
      page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
      page.on('requestfailed', (r) => errors.push(`xarxa: ${r.url()}: ${r.failure()?.errorText}`));
      const resultat = { nivell, viewport: `${width}x${height}`, errors };
      try {
        await page.goto(`${base}/joc/index.html?debug&qualitat=baixa&nivell=${nivell}&jugar&repetir=1`, { waitUntil: 'domcontentloaded', timeout: 90000 });
        await page.waitForFunction(() => window.joc?.estat?.nivell?.fase === 'joc', null, { timeout: 90000 });
        // Deixem que els panells tardans apareguen abans de mesurar-los.
        await page.waitForTimeout(1500);
        resultat.solapaments = await page.evaluate(({ nivell, width }) => {
          const rect = (selector) => {
            const el = document.querySelector(selector);
            if (!el || getComputedStyle(el).display === 'none') return null;
            return el.getBoundingClientRect();
          };
          const toca = (a, b) => a && b && a.left < b.right && a.right > b.left
            && a.top < b.bottom && a.bottom > b.top;
          const trobats = [];
          const comprovar = (a, b) => { if (toca(rect(a), rect(b))) trobats.push(`${a} / ${b}`); };
          if (nivell === 'castello' && width === 1280) {
            comprovar('#fets-objectiu', '#iagus-onada');
            comprovar('#fets-objectiu', '.fets-onada-cares');
            comprovar('#fets-objectiu', '.fets-recerca-hud');
          }
          if (nivell === 'morella' && width === 412) {
            comprovar('.fets-tut-objectiu', '.fets-iaia-bafarada');
            comprovar('.fets-tut-ajuda', '.fets-minimapa');
          }
          return trobats;
        }, { nivell, width });
        for (const parella of resultat.solapaments) errors.push(`solapament: ${parella}`);
        resultat.id = await page.evaluate(() => {
          // La captura és de l'entrada, no una simulació de la partida. Aturar
          // el render evita saturar SwiftShader en les quinze captures seguides.
          joc.bucle.aturar();
          return joc.dades.nivell.id;
        });
        await page.screenshot({ path: path.join(directori, `${nivell}-${width}x${height}.png`), timeout: 60000, animations: 'disabled' });
      } catch (e) { errors.push(`entrada: ${e.message}`); }
      resultats.push(resultat);
      console.log(JSON.stringify(resultat));
      await context.close();
    }
  }
} finally {
  await browser.close();
  await fs.writeFile(path.join(directori, 'resultats.json'), JSON.stringify(resultats, null, 2));
}
if (resultats.some((r) => r.errors.length)) process.exitCode = 1;
