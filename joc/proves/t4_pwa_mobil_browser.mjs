/**
 * T4 · comprovació de navegador real: mòbil, cache i arrencada offline.
 *
 * Servidor: python3 -m http.server 8123 --bind 0.0.0.0
 * Dependències locals (no formen part del repositori):
 *   npm install --no-save --no-package-lock playwright @sparticuz/chromium
 * Execució:
 *   AWS_LAMBDA_JS_RUNTIME=nodejs22.x node joc/proves/t4_pwa_mobil_browser.mjs [http://127.0.0.1:8123]
 *
 * No s'inclou en `node --test`: el CI de contractes no ha de descarregar Chromium.
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:8123';
const executablePath = process.env.CHROMIUM_PATH
  || await (await import('@sparticuz/chromium')).default.executablePath();

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});

try {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  const url = `${base}/joc/index.html?debug&jugar&tactil=1`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.joc?.serveis?.obtenir?.('motor'), null, { timeout: 120000 });
  await page.waitForFunction(() => navigator.serviceWorker?.ready, null, { timeout: 120000 });
  // `ready` espera l'activate, i per tant l'install ha acabat el precache complet.
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 30000 });
  await page.waitForFunction(() => window.joc?.serveis?.obtenir?.('motor'), null, { timeout: 120000 });

  const mobil = await page.evaluate(async () => {
    const motor = window.joc.serveis.obtenir('motor');
    const botons = [...document.querySelectorAll('#fets-tactil button')]
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => ({ ample: r.width, alt: r.height }));
    const cachesPwa = await caches.keys();
    return {
      qualitat: motor.estadistiques().qualitat,
      escala: motor.estadistiques().escala,
      render: motor.renderInfo(),
      botons,
      cachesPwa,
    };
  });
  assert.equal(mobil.qualitat, 'baixa', 'el mòbil estrena qualitat baixa');
  assert.equal(mobil.escala, 0.55, 'la resolució interna baixa abans de renderitzar');
  assert.equal(mobil.render.ombres, false, 'en baixa no es calculen ombres reals');
  assert.equal(mobil.render.postproces, false, 'en baixa no hi ha postprocessament');
  assert.ok(mobil.botons.length >= 8, 'la barra tàctil queda disponible');
  for (const boto of mobil.botons) {
    assert.ok(boto.ample >= 44 && boto.alt >= 44, `control massa menut: ${boto.ample}×${boto.alt}`);
  }
  assert.ok(mobil.cachesPwa.some((nom) => nom.endsWith('-estatic')), 'el service worker ha creat la cache estàtica');
  assert.ok(mobil.cachesPwa.some((nom) => nom.endsWith('-recursos')), 'el service worker ha creat la cache de recursos');

  // Una pàgina nova evita la cache HTTP en memòria de la primera navegació.
  await context.setOffline(true);
  const offline = await context.newPage();
  await offline.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await offline.waitForFunction(() => window.joc?.serveis?.obtenir?.('motor'), null, { timeout: 90000 });
  const resultatOffline = await offline.evaluate(() => ({
    controlat: !!navigator.serviceWorker?.controller,
    qualitat: window.joc.serveis.obtenir('motor').estadistiques().qualitat,
    nivell: window.joc.dades?.nivell?.id ?? null,
  }));
  assert.equal(resultatOffline.controlat, true, 'la segona obertura offline passa pel service worker');
  assert.equal(resultatOffline.qualitat, 'baixa', 'el joc offline manté la configuració mòbil');
  assert.ok(resultatOffline.nivell, 'l’HTML, dades i mòduls precachejats han arrencat offline');
  assert.deepEqual(errors, [], `errors JavaScript en la primera obertura: ${errors.join(' | ')}`);
  console.log(JSON.stringify({ mobil, resultatOffline }, null, 2));
  await context.close();
} finally {
  await browser.close();
}
