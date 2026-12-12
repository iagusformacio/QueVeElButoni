#!/usr/bin/env node
/**
 * T1 · Playtest headless determinista dels cinc nivells.
 *
 * Necessita Playwright i Chromium. Exemple reproductible amb Chromium extern:
 *   node servidor.mjs 8769
 *   npm install --prefix /tmp/qvb-playwright --no-save playwright-core @sparticuz/chromium
 *   PLAYWRIGHT_MODULE=/tmp/qvb-playwright/node_modules/playwright-core/index.mjs \\
 *   PLAYWRIGHT_CHROMIUM_MODULE=/tmp/qvb-playwright/node_modules/@sparticuz/chromium/build/index.js \\
 *   node joc/proves/t1_playtest_nivells.mjs
 *   PLAYWRIGHT_MODULE=/ruta/playwright-core/index.mjs \
 *   PLAYWRIGHT_EXECUTABLE_PATH=/ruta/chromium \
 *   node joc/proves/t1_playtest_nivells.mjs
 * T1_BASE_URL permet canviar l'adreça del servidor local. No toca workflows ni deps.
 *
 * El recorregut obri el joc real amb ?debug, salta només el tutorial inicial,
 * construïx una sala mitjançant el servei real, dispara cada onada pel calendari
 * JOC_MINUT i deixa que onades.js cree els invasors. Perquè el test siga ràpid i
 * reproduïble, neteja cada colla amb l'API d'entitats; els gegants de B16 es posen
 * en l'estat final de fugida validat pel mateix servei. Després exercita el servei
 * de victòria o derrota propi del nivell i captura la UI final a les tres mides.
 * No és un playtest de la IA d'invasors ni substituïx la revisió humana de combat.
 */
import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const PROVES = dirname(fileURLToPath(import.meta.url));
const JOC = resolve(PROVES, '..');
const ROOT = resolve(JOC, '..');
const BASE_URL = process.env.T1_BASE_URL ?? 'http://127.0.0.1:8769/joc/index.html';
const CAPTURES = resolve(process.env.T1_CAPTURE_DIR ?? join(PROVES, 'captures', 't1'));
const RESOLUCIONS = [
  { id: '1880x864', width: 1880, height: 864 },
  { id: '1280x720', width: 1280, height: 720 },
  { id: '412x915', width: 412, height: 915 },
];
const NIVELLS = [
  { id: 'micalet', query: 'micalet' },
  { id: 'morella', query: 'morella' },
  { id: 'peniscola', query: 'peniscola' },
  { id: 'castello', query: 'castello' },
  { id: 'vilareal', query: 'vilareal' },
].filter((n) => !process.env.T1_ONLY_LEVEL || n.id === process.env.T1_ONLY_LEVEL);
const errors = [];
const resultats = [];

async function carregarPlaywright() {
  const mod = process.env.PLAYWRIGHT_MODULE
    ? await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href)
    : await import('playwright');
  const chromium = mod.chromium ?? mod.default?.chromium;
  assert.ok(chromium, 'No trobe chromium a PLAYWRIGHT_MODULE / playwright');

  if (process.env.PLAYWRIGHT_CHROMIUM_MODULE) {
    const modulPath = resolve(process.env.PLAYWRIGHT_CHROMIUM_MODULE);
    const pack = await import(pathToFileURL(modulPath).href);
    const lambda = pack.default;
    assert.ok(lambda?.executablePath && pack.inflate, 'PLAYWRIGHT_CHROMIUM_MODULE no exporta Chromium');
    const bin = join(dirname(modulPath), '..', 'bin');
    await pack.inflate(join(bin, 'al2023.tar.br'));
    process.env.LD_LIBRARY_PATH = [join(tmpdir(), 'al2023', 'lib'), process.env.LD_LIBRARY_PATH]
      .filter(Boolean).join(':');
    return chromium.launch({ headless: true, executablePath: await lambda.executablePath(), args: lambda.args });
  }

  const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  const args = (process.env.PLAYWRIGHT_ARGS ?? '').split(/\s+/).filter(Boolean);
  return chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}), args });
}

function URLDeNivell(id) {
  const url = new URL(BASE_URL);
  url.searchParams.set('nivell', id);
  url.searchParams.set('debug', '');
  url.searchParams.set('jugar', '');
  url.searchParams.set('repetir', '1'); // evita la vinyeta d'entrada; el test és del nivell
  url.searchParams.set('qualitat', 'baixa');
  return url.href;
}

function escoltar(page, etiqueta) {
  page.on('pageerror', (e) => errors.push({ cas: etiqueta, tipus: 'pageerror', missatge: e.message }));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push({ cas: etiqueta, tipus: 'console', missatge: m.text() });
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push({ cas: etiqueta, tipus: 'http', estat: r.status(), url: r.url() });
  });
  page.on('requestfailed', (r) => errors.push({ cas: etiqueta, tipus: 'requestfailed', url: r.url(), missatge: r.failure()?.errorText }));
}

async function obrirPartida(browser, nivell, cami) {
  const context = await browser.newContext({ viewport: RESOLUCIONS[0], deviceScaleFactor: 1 });
  const page = await context.newPage();
  escoltar(page, cami);
  await page.goto(URLDeNivell(nivell.query), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.joc?.estat?.nivell?.fase === 'joc', null, { timeout: 60000 });
  await page.evaluate(() => {
    const tutorial = joc.serveis.obtenir('joc.tutorial');
    if (tutorial?.estat?.().actiu) tutorial.saltar();
    // Punt de control determinista: el smoke no queda a mercé d'una targeta
    // d'entrada que demane una pausa de presentació.
    joc.estat.temps.pausat = false;
  });
  await page.waitForTimeout(150);
  // Congela el rellotge entre accions; cada onada s'avança després amb JOC_MINUT.
  await page.evaluate(() => { joc.estat.temps.pausat = true; });
  return { context, page };
}

async function construirSala(page) {
  return page.evaluate(() => {
    const C = joc.C;
    const api = joc.serveis.obtenir('joc.construccio');
    const tipus = [C.SALA.CAU, C.SALA.FORN, C.SALA.SAC, C.SALA.RONDALLES];
    for (const sala of tipus) {
      for (let z = 0; z < joc.mapa.alcada; z++) {
        for (let x = 0; x < joc.mapa.amplada; x++) {
          if (!api.potConstruir('sala', sala, x, z).ok) continue;
          if (api.construir('sala', sala, x, z)) return { sala, x, z };
        }
      }
    }
    throw new Error('No s’ha pogut construir cap sala amb el servei real');
  });
}

async function jugarOnades(page) {
  return page.evaluate(() => {
    const ctx = joc;
    const C = ctx.C;
    const onades = ctx.serveis.obtenir('joc.onades');
    const registres = [];
    for (const ona of ctx.dades.nivell.onades ?? []) {
      const [hora, minut] = ona.hora.split(':').map(Number);
      ctx.estat.temps.hora = hora;
      ctx.estat.temps.minut = minut;
      ctx.bus.emit(C.EV.JOC_MINUT, { hora, minut });
      const creades = [];
      // Recorre la cua real de la porta amb el mateix tick de producció.
      for (let i = 0; i < 100 && onades._cua.length; i++) {
        const abans = ctx.entitats.perCategoria(C.CATEGORIA.HEROI).length;
        onades.tick(1);
        const ara = ctx.entitats.perCategoria(C.CATEGORIA.HEROI);
        if (ara.length > abans) creades.push(...ara.slice(abans).map((e) => e.tipus));
      }
      if (onades._cua.length) throw new Error(`La cua de l’onada ${ona.num} no s’ha buidat`);
      // El playtest comprava la creació de la colla, no el comportament de la IA.
      for (const ent of ctx.entitats.perCategoria(C.CATEGORIA.HEROI)) ctx.entitats.eliminar(ent.id);
      registres.push({ onada: ona.num, esperats: ona.herois?.reduce((s, h) => s + (h.quantitat ?? 1), 0) ?? 0, creats: creades.length });
    }
    return registres;
  });
}

async function prepararB16(page) {
  return page.evaluate(() => {
    const b16 = joc.serveis.obtenir('joc.b16');
    if (!b16?.actiu) return { actiu: false };
    const objectius = b16.actorsNivell.filter((a) => a.dades?.objectiuB16);
    for (const actor of objectius) {
      // Fixture de finalització: el contracte de B16 només valida la fugida
      // confirmada; l'algorisme i el camí de fugida no són l'objectiu de T1.
      actor.dades.valentia = 0;
      actor.dades.fugidaPerValentia = true;
      actor.dades.fugida = { confirmada: true, tipus: 'porta', desti: null };
      actor.dades.estat = 'fora';
      actor.dades.fora = true;
    }
    return { actiu: true, objectius: objectius.length, finalitzable: b16.finalitzable() };
  });
}

async function guanyar(page, id) {
  return page.evaluate((nivellId) => {
    const ctx = joc;
    if (nivellId === 'micalet') {
      ctx.estat.flags['jugabilitat.falleraDerrotada'] = true;
      // El Micalet només materialitza la victòria pendent a les 24:00.
      ctx.estat.temps.hora = 24;
      ctx.estat.temps.minut = 0;
      return ctx.serveis.obtenir('joc.final').victoria('fallera');
    }
    if (nivellId === 'peniscola') {
      ctx.serveis.obtenir('joc.b14_final').tick(2.1);
      return ctx.estat.nivell.fase === ctx.C.FASE.VICTORIA;
    }
    ctx.serveis.obtenir('joc.victoria_onades').tick(2.1);
    return ctx.estat.nivell.fase === ctx.C.FASE.VICTORIA;
  }, id);
}

async function perdre(page, id) {
  return page.evaluate((nivellId) => {
    const ctx = joc;
    if (nivellId === 'peniscola') {
      const final = ctx.serveis.obtenir('joc.b14_final');
      ctx.estat.recursos.caramels = 0;
      for (const ent of ctx.entitats.perCategoria(ctx.C.CATEGORIA.HEROI)) ctx.entitats.eliminar(ent.id);
      for (const ent of ctx.entitats.perTipus(ctx.C.ITEM.CARAMELS)) ctx.entitats.eliminar(ent.id);
      for (const ent of ctx.entitats.perTipus(ctx.C.MONSTRE.BUTONI)) {
        ent.dades.caramels = 0;
        ent.dades.caramelsRobatori = 0;
      }
      final._zeroPerRobatori = true; // saldo exhaurit per robatori; sense recuperació possible
      final.tick(0.1);
      return ctx.estat.nivell.fase === ctx.C.FASE.DERROTA;
    }
    const perola = ctx.sales.perTipus(ctx.C.SALA.PEROLA)[0];
    if (perola) perola.dades.vida = 0;
    ctx.serveis.obtenir('joc.combat')._derrotaPerola();
    return ctx.estat.nivell.fase === ctx.C.FASE.DERROTA;
  }, id);
}

async function comprovarFinal(page, resultat, etiqueta) {
  await page.waitForFunction(() => !!document.querySelector('.fets-final'), null, { timeout: 60000 });
  await page.waitForTimeout(250);
  const dades = await page.evaluate(() => {
    const arrel = document.querySelector('#fets') ?? document.querySelector('#ui');
    const panel = document.querySelector('.fets-final');
    const titol = panel?.querySelector('h1')?.textContent?.trim() ?? '';
    const botons = [...(panel?.querySelectorAll('button') ?? [])].map((b) => b.textContent.trim());
    const img = panel?.querySelector('.fets-final-ilustracio img');
    return {
      titol, botons,
      esVictoria: panel?.classList.contains('fets-final-victoria') ?? false,
      ample: panel?.getBoundingClientRect().width ?? 0,
      alçada: panel?.getBoundingClientRect().height ?? 0,
      scroll: arrel ? { clientHeight: arrel.clientHeight, scrollHeight: arrel.scrollHeight, overflowY: getComputedStyle(arrel).overflowY } : null,
      laminaCarregada: !img || (img.complete && img.naturalWidth > 0),
      targetaOberta: document.querySelector('#fets-targeta')?.hidden === false,
      text: panel?.innerText ?? '',
    };
  });
  assert.ok(dades.titol, `${etiqueta}: falta el títol final`);
  assert.ok(dades.botons.length >= 2, `${etiqueta}: falten accions finals`);
  assert.ok(dades.laminaCarregada, `${etiqueta}: la làmina final no ha carregat`);
  assert.ok(dades.ample > 0 && dades.alçada > 0, `${etiqueta}: panel final sense dimensions`);
  assert.ok(dades.text.trim(), `${etiqueta}: pantalla final buida`);
  assert.equal(dades.targetaOberta, false, `${etiqueta}: una targeta d’ajuda tapa el resultat`);
  assert.equal(dades.esVictoria, resultat === 'victoria', `${etiqueta}: la UI no distingix el resultat`);
  return dades;
}

async function capturaVictoria(browser, nivell, resultatsOnades, construccio, b16) {
  const etiqueta = `${nivell.id}-victoria`;
  const { context, page } = await obrirPartida(browser, nivell, etiqueta);
  try {
    const sala = await construirSala(page);
    assert.ok(sala.sala, `${etiqueta}: no s’ha construït cap sala`);
    const onades = await jugarOnades(page);
    assert.equal(onades.length, resultatsOnades, `${etiqueta}: recompte d’onades inesperat`);
    for (const r of onades) assert.ok(r.creats > 0, `${etiqueta}: l’onada ${r.onada} no ha creat invasors`);
    const estatB16 = await prepararB16(page);
    if (b16) assert.ok(estatB16.finalitzable, `${etiqueta}: el nivell B16 encara no és finalitzable`);
    const guanyat = await guanyar(page, nivell.id);
    assert.ok(guanyat, `${etiqueta}: el servei del nivell no ha concedit la victòria`);
    await page.evaluate(() => joc.bucle?.aturar?.());
    const final = await comprovarFinal(page, 'victoria', etiqueta);
    // El fons i la làmina són CSS/imatges de la UI final; amaguem el canvas 3D
    // que queda animant darrere del panell per a evitar bloquejos de captura GPU.
    await page.addStyleTag({ content: 'canvas { visibility: hidden !important; }' });
    await page.evaluate(() => joc.bucle?.aturar?.());
    const captures = [];
    for (const mida of RESOLUCIONS) {
      await page.setViewportSize({ width: mida.width, height: mida.height });
      await page.waitForTimeout(120);
      // La captura conserva la part superior (títol + làmina); el contenidor
      // permet desplaçar-se després fins als controls quan la pantalla és baixa.
      await page.evaluate(() => {
        window.scrollTo(0, 0);
        for (const e of document.querySelectorAll('*')) if (e.scrollTop) e.scrollTop = 0;
      });
      const capçalera = await page.locator('.fets-final h1').boundingBox();
      assert.ok(capçalera && capçalera.y >= 0 && capçalera.y < mida.height, `${etiqueta}/${mida.id}: el títol queda retallat`);
      const desti = join(CAPTURES, `${nivell.id}-victoria-${mida.id}.jpg`);
      await page.screenshot({ path: desti, type: 'jpeg', quality: 70, animations: 'disabled', timeout: 120000 });
      // Confirma que els tres controls continuen accessibles dins del contenidor
      // desplaçable fins i tot quan el panel és més alt que la finestra mòbil.
      await page.locator('.fets-menu-botons').scrollIntoViewIfNeeded();
      const controlsVisibles = await page.locator('.fets-menu-botons button').evaluateAll((bs) => bs.every((b) => {
        const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0;
      }));
      assert.ok(controlsVisibles, `${etiqueta}/${mida.id}: hi ha controls finals sense àrea visible`);
      const bytes = (await stat(desti)).size;
      assert.ok(bytes < 5 * 1024 * 1024, `Captura massa gran: ${desti} (${bytes} bytes)`);
      captures.push({ fitxer: desti.slice(ROOT.length + 1), resolucio: mida.id, bytes });
    }
    return { nivell: nivell.id, resultat: 'victoria', titol: final.titol, construccio: sala, onades, b16: estatB16, captures };
  } finally { await context.close(); }
}

async function capturaDerrota(browser, nivell) {
  const etiqueta = `${nivell.id}-derrota`;
  const { context, page } = await obrirPartida(browser, nivell, etiqueta);
  try {
    const sala = await construirSala(page);
    assert.ok(sala.sala, `${etiqueta}: no s’ha construït cap sala`);
    const acabada = await perdre(page, nivell.id);
    assert.ok(acabada, `${etiqueta}: el servei del nivell no ha concedit la derrota`);
    await page.evaluate(() => joc.bucle?.aturar?.());
    const final = await comprovarFinal(page, 'derrota', etiqueta);
    await page.addStyleTag({ content: 'canvas { visibility: hidden !important; }' });
    const desti = join(CAPTURES, `${nivell.id}-derrota-1880x864.jpg`);
    await page.screenshot({ path: desti, type: 'jpeg', quality: 70, animations: 'disabled', timeout: 120000 });
    const bytes = (await stat(desti)).size;
    assert.ok(bytes < 5 * 1024 * 1024, `Captura massa gran: ${desti} (${bytes} bytes)`);
    return { nivell: nivell.id, resultat: 'derrota', titol: final.titol, construccio: sala, captura: desti.slice(ROOT.length + 1), bytes };
  } finally { await context.close(); }
}

async function desarResum() {
  const resum = { data: new Date().toISOString(), baseUrl: BASE_URL, resolucionsVictoria: RESOLUCIONS.map(({ id }) => id), casos: resultats, errors };
  await writeFile(join(CAPTURES, 'resultats.json'), `${JSON.stringify(resum, null, 2)}\n`);
}

async function main() {
  await mkdir(CAPTURES, { recursive: true });
  const browser = await carregarPlaywright();
  try {
    for (const nivell of NIVELLS) {
      console.log(`[T1] ${nivell.id}: victòria i derrota…`);
      const fitxerNivell = nivell.id === 'micalet'
        ? join(JOC, 'dades', 'nivell1.json')
        : join(JOC, 'dades', 'nivells', `${nivell.id}.json`);
      const dades = JSON.parse(await (await import('node:fs/promises')).readFile(fitxerNivell, 'utf8'));
      const onades = dades.onades?.length ?? 1;
      const victoriosa = await capturaVictoria(browser, nivell, onades, null, ['castello', 'vilareal'].includes(nivell.id));
      resultats.push(victoriosa);
      await desarResum();
      const derrota = await capturaDerrota(browser, nivell);
      resultats.push(derrota);
      await desarResum();
    }
  } finally { await browser.close(); }
  await desarResum();
  console.log(JSON.stringify({ casos: resultats.length, captures: resultats.reduce((n, r) => n + (r.captures?.length ?? 1), 0), errors, resultats }, null, 2));
  assert.deepEqual(errors, [], 'Hi ha errors JavaScript, consola o HTTP; mira resultats.json');
}

main().catch((err) => {
  console.error(`T1 PLAYTEST: ${err?.stack ?? err}`);
  process.exitCode = 1;
});
