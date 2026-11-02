/**
 * gegants_r30v2.prova.mjs — proves dels models de Tombatossals i Pasqualet (R30-GEGANTS-v2 · CAIXA2)
 *
 *   node proves/gegants_r30v2.prova.mjs        (o dins de `node --test 'proves/**\/*.prova.mjs'`)
 *
 * Carrega els models REALS (amb three r170 de `vendor/`, gràcies a `_resol_three.mjs`) i comprova
 * l'encàrrec de la nota 1840: escala respecte del Papa Luna, les tres postures de cada gegant,
 * cap NaN, variants, alliberament de recursos i les regles de disseny (res de violència: el garrot
 * cau a terra, les mans van a les orelles; el faldó amaga el portador).
 */
import { register } from 'node:module';
import { prova, provaAsync, igual, cert, resum } from './arnes.mjs';

register('./_resol_three.mjs', import.meta.url);
const THREE = await import('three');
const T = await import('../src/art/criatures/tombatossals.js');
const Q = await import('../src/art/criatures/pasqualet.js');
const { crearPapaLuna } = await import('../src/art/criatures/papa_luna.js');
const { ANIM } = await import('../src/nucli/contracte.js');

/** Caixa del que es veu (les malles d'expressió amagades i el garrot de terra amagat no compten). */
function caixaVisible(obj, filtre = () => true) {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3();
  obj.traverseVisible((o) => {
    if (!o.isMesh || !filtre(o)) return;
    o.geometry.computeBoundingBox();
    b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
  });
  return b;
}
/** Alçades mínima i màxima reals (vèrtex a vèrtex: la caixa d'un objecte girat enganya). */
function extremsY(obj) {
  obj.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  let min = Infinity, max = -Infinity;
  obj.traverseVisible((o) => {
    if (!o.isMesh) return;
    const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); min = Math.min(min, v.y); max = Math.max(max, v.y); }
  });
  return { min, max };
}
const tris = (obj) => { let n = 0; obj.traverseVisible((o) => { if (o.isMesh) n += o.geometry.attributes.position.count / 3; }); return n; };
function senseNaN(obj) {
  let ok = true;
  obj.traverse((o) => {
    for (const v of [...o.position.toArray(), ...o.rotation.toArray().slice(0, 3), ...o.scale.toArray()]) if (!Number.isFinite(v)) ok = false;
    if (o.isMesh) { const a = o.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 7) if (!Number.isFinite(a[i])) { ok = false; break; } }
  });
  return ok;
}
const papa = crearPapaLuna({ variant: 0, ambTron: false, estatua: false }, {});
papa.postura = 1;
const ALT_PAPA = caixaVisible(papa.objecte ?? papa.grup).max.y;
const DTS = [1 / 60, 0, 0.25, 1 / 30, -0.1, 1.0, 1 / 144, NaN, 0.016];
const totesAnims = Object.values(ANIM);

console.log('R30-GEGANTS-v2 · Tombatossals', T.VERSIO_TOMBATOSSALS, '· Pasqualet', Q.VERSIO_PASQUALET, '· Papa Luna dret', ALT_PAPA.toFixed(3));

/* ───────────── Tombatossals ───────────── */

prova('Tombatossals: v2.0.3, constants i API (la de papa_luna.js + aturar/reclutar/posar)', () => {
  igual(T.VERSIO_TOMBATOSSALS, '2.0.3');
  igual(T.POSTURES_TOMBATOSSALS.join(','), 'caminar,aturat,reclutat');
  const t = T.crearTombatossals();
  for (const f of ['actualitzar', 'posar', 'aturar', 'reclutar', 'forcar', 'punts', 'flash', 'destruir', 'alliberar']) {
    igual(typeof t[f], 'function', f);
  }
  cert(t.objecte?.isObject3D, 'objecte és un Object3D');
  igual(t.alcada, T.ALCADA_TOMBATOSSALS);
  igual(t.radi, T.RADI_TOMBATOSSALS);
  igual(typeof T.default.crearTombatossals, 'function');
  igual(typeof T.alliberarTombatossals, 'function');
  t.destruir();
});

prova('Tombatossals: alçada visible ≈ ALCADA (±4 %) i 1,35–1,6 voltes el Papa Luna', () => {
  const t = T.crearTombatossals();
  const b = caixaVisible(t.objecte);
  cert(Math.abs(b.max.y - T.ALCADA_TOMBATOSSALS) / T.ALCADA_TOMBATOSSALS < 0.04, `alçada ${b.max.y.toFixed(3)}`);
  const ext = extremsY(t.objecte);
  cert(ext.min > -0.01 && ext.min < 0.02, `els peus al sòl (${ext.min.toFixed(3)})`);
  const r = b.max.y / ALT_PAPA;
  cert(r > 1.35 && r < 1.6, `ràtio amb el Papa ${r.toFixed(2)}`);
  const cos = caixaVisible(t.objecte, (o) => !/garrot/.test(o.name));
  const mig = Math.max(-cos.min.x, cos.max.x, -cos.min.z, cos.max.z);
  // el radi és de col·lisió (el tronc i les cames); el puny que agafa el bastó en pot eixir un poc
  cert(mig <= T.RADI_TOMBATOSSALS * 1.25, `el cos cap dins del radi (${mig.toFixed(3)})`);
  t.destruir();
});

prova('Tombatossals: triangles visibles ≤ 8.000 (és únic a l\'escena)', () => {
  const t = T.crearTombatossals();
  const n = tris(t.objecte);
  cert(n > 2500 && n <= 8000, `${n} triangles`);
  t.destruir();
});

prova('Tombatossals: cap NaN amb totes les animacions, 3 variants i dt estranys', () => {
  for (let v = 0; v < 3; v++) {
    const t = T.crearTombatossals({ variant: v });
    let i = 0;
    for (const anim of totesAnims) {
      for (let k = 0; k < 14; k++) t.actualitzar(DTS[(i++) % DTS.length], { anim, reclutat: v === 2 });
    }
    for (const nom of ['caminar', 'aturat', 'reclutat', 'repos', 'correr', 'fugint', 'picar', 'ferit', 'dorm']) {
      for (const f of [0, 0.37, 0.81]) t.posar(nom, f);
    }
    cert(senseNaN(t.objecte), `variant ${v} sense NaN`);
    t.destruir();
  }
});

prova('Tombatossals: 3 variants amb colors distints (faixa, mocador, armilla)', () => {
  const mitjana = (v) => {
    const t = T.crearTombatossals({ variant: v });
    const m = t.objecte.getObjectByName('tomba_tors');
    const c = m.geometry.attributes.color.array;
    let s = 0; for (let i = 0; i < c.length; i++) s += c[i] * ((i % 3) + 1);
    t.destruir();
    return s / c.length;
  };
  const [a, b, c] = [0, 1, 2].map(mitjana);
  cert(Math.abs(a - b) > 1e-3 && Math.abs(b - c) > 1e-3 && Math.abs(a - c) > 1e-3, 'colors distints');
});

prova('Tombatossals aturat per la traca: mans a les orelles, ulls apretats i el garrot a terra', () => {
  const t = T.crearTombatossals();
  t.posar('aturat', 0.3);
  const q = t.punts();
  const dE = q.maEsq.distanceTo(q.orellaEsq);
  const dD = q.maDreta.distanceTo(q.orellaDreta);
  cert(dE < 0.14 && dD < 0.14, `mans a ${dE.toFixed(3)} i ${dD.toFixed(3)} m de les orelles`);
  igual(t.garrot, 'terra');
  igual(t.expressio, 'ai');
  cert(t.parts.ulls.ai.visible && !t.parts.ulls.oberts.visible, 'ulls apretats');
  cert(t.parts.garrotTerra.visible && !t.parts.garrot.visible, 'el garrot de la mà s\'amaga i el de terra es veu');
  const g = extremsY(t.parts.garrotTerra);
  cert(g.min > -0.015 && g.min < 0.03, `el garrot toca el sòl (min ${g.min.toFixed(3)})`);
  cert(g.max < 0.25, `el garrot està estés (max ${g.max.toFixed(3)})`);
  t.destruir();
});

prova('Tombatossals: el motor l\'atura amb `estabornit` i el garrot cau en menys de mig segon', () => {
  const t = T.crearTombatossals();
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 60, { anim: ANIM.CAMINAR });
  igual(t.garrot, 'ma');
  for (let i = 0; i < 40; i++) t.actualitzar(1 / 60, { anim: ANIM.ESTABORNIT });
  igual(t.postura, 'aturat');
  igual(t.garrot, 'terra');
  const q = t.punts();
  cert(q.garrotPom.y < 0.2, `pom a terra (${q.garrotPom.y.toFixed(3)})`);
  cert(Math.max(q.maEsq.distanceTo(q.orellaEsq), q.maDreta.distanceTo(q.orellaDreta)) < 0.16, 'mans a les orelles');
  for (let i = 0; i < 40; i++) t.actualitzar(1 / 60, { anim: ANIM.REPOS });
  igual(t.garrot, 'ma', 'passada la traca, torna a agafar el garrot');
  t.destruir();
});

prova('Tombatossals reclutat: alça el garrot per damunt del cap, riu; després el porta a l\'espatla', () => {
  const t = T.crearTombatossals();
  t.posar('reclutat', 0.25);
  const q = t.punts();
  igual(t.garrot, 'amunt');
  igual(t.expressio, 'riu');
  cert(q.garrotPom.y > 2.6, `pom alçat (${q.garrotPom.y.toFixed(2)})`);
  cert(q.maEsq.y < 1.45 && q.maEsq.y > 0.9, `l'altra mà al maluc (${q.maEsq.y.toFixed(2)})`);
  t.posar('repos', 0);
  igual(t.reclutat, true);
  igual(t.garrot, 'espatla');
  igual(t.expressio, 'riu');
  t.posar('caminar', 0.3);
  igual(t.garrot, 'espatla');
  t.destruir();
});

prova('Tombatossals caminant: peus al sòl tot el cicle i el garrot de bastó toca terra', () => {
  const t = T.crearTombatossals();
  let minB = 9;
  for (let f = 0; f < 1; f += 0.05) {
    t.posar('caminar', f, { reclutat: false });
    const b = caixaVisible(t.objecte, (o) => !/garrot/.test(o.name));
    cert(b.min.y > -0.02, `peus per davall del sòl a la fase ${f.toFixed(2)} (${b.min.y.toFixed(3)})`);
    minB = Math.min(minB, t.punts().garrotPunta.y);
  }
  cert(minB < 0.08 && minB > -0.03, `la punta del garrot arriba al sòl (${minB.toFixed(3)})`);
  t.destruir();
});

prova('Tombatossals: atacar = picar a terra (el garrot no ix de la mà ni passa del cap)', () => {
  const t = T.crearTombatossals({ reclutat: true });
  let maxPom = 0;
  for (let i = 0; i < 120; i++) {
    t.actualitzar(1 / 60, { anim: ANIM.ATACAR });
    if (i < 20) continue;          // primer acaba la mescla des de l'espatla
    igual(t.garrot, 'ma');
    maxPom = Math.max(maxPom, t.punts().garrotPom.y);
  }
  igual(t.postura, 'picar');
  cert(maxPom < 2.45, `el pom no passa del cap (${maxPom.toFixed(2)})`);
  t.destruir();
});

await provaAsync('Tombatossals: aturar() i reclutar() tornen promeses que es resolen', async () => {
  const t = T.crearTombatossals();
  const p1 = t.aturar({ durada: 0.3 });
  for (let i = 0; i < 10; i++) t.actualitzar(0.05, { anim: ANIM.CAMINAR });
  await Promise.race([p1, new Promise((_, n) => setTimeout(() => n(new Error('aturar no es resol')), 200))]);
  const p2 = t.reclutar({ durada: 0.3 });
  t.actualitzar(0.05, {});
  igual(t.postura, 'reclutat');
  for (let i = 0; i < 10; i++) t.actualitzar(0.05, {});
  await Promise.race([p2, new Promise((_, n) => setTimeout(() => n(new Error('reclutar no es resol')), 200))]);
  igual(t.reclutat, true);
  igual(t.estat.postura, 'repos');
  t.destruir();
});

prova('Tombatossals: equilibri.herois.tombatossals.alcada reescala el model', () => {
  const t = T.crearTombatossals({}, { herois: { tombatossals: { alcada: 1.2, radi: 0.3 } } });
  const b = caixaVisible(t.objecte);
  cert(Math.abs(b.max.y - 1.2) < 0.06, `alçada ${b.max.y.toFixed(3)}`);
  igual(t.radi, 0.3);
  t.destruir();
});

prova('Tombatossals: destruir/alliberar allibera totes les geometries i el material', () => {
  const t = T.crearTombatossals();
  const geoms = new Set();
  t.objecte.traverse((o) => { if (o.isMesh) geoms.add(o.geometry); });
  let n = 0;
  for (const g of geoms) g.addEventListener('dispose', () => n++);
  let mat = 0;
  t.materials.cos.addEventListener('dispose', () => mat++);
  t.alliberar();
  igual(n, geoms.size, 'geometries alliberades');
  igual(mat, 1, 'material alliberat');
});

prova('Tombatossals 2.0.2 i el B15-02 v2: fugida bloquejada → quiet i espantat; alCau → amagat; fora no peta', () => {
  igual(T.VERSIO_TOMBATOSSALS, '2.0.3');
  const t = T.crearTombatossals();
  // la forma exacta del B15-02 v2 (CAIXA, 01/11 20:57): estat a dades i fugida amb bloquejada/decidit/motiu/recalculs
  const ent = { anim: ANIM.REPOS, visible: true, dades: { valentia: 0, valentiaMax: 100, impactes: [], estat: 'fugint',
    fugida: { tipus: 'porta', desti: { x: 3, z: 0 }, motiu: 'camí lliure', confirmada: false, bloquejada: false, decidit: 0, recalculs: 0 } } };
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'fugint', 'amb camí, fuig');
  ent.dades.fugida.bloquejada = true; ent.dades.fugida.desti = null; ent.dades.fugida.motiu = 'sense porta ni cau';
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'aturat', 'bloquejada: quiet i espantat, ja no «corre en el lloc»');
  igual(t.garrot, 'terra', 'bloquejada: ha deixat caure el garrot');
  const q = t.punts();
  cert(q.maEsq.distanceTo(q.orellaEsq) < 0.16 && q.maDreta.distanceTo(q.orellaDreta) < 0.16, 'bloquejada: les mans a les orelles');
  cert(senseNaN(t.objecte), 'bloquejada: sense NaN');
  ent.dades.fugida.bloquejada = false; ent.dades.fugida.desti = { x: 9, z: 9 }; ent.dades.fugida.tipus = 'cau';
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'fugint', 'recalculat cap al Cau: torna a fugir');
  ent.dades.estat = 'alCau'; ent.dades.fugida.confirmada = true;
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'aturat', 'al Cau: amagat i espantat');
  igual(t.reclutat, false, 'al Cau encara no és reclutat');
  ent.anim = ANIM.CELEBRAR;                                   // si el motor demana una altra cosa, mana el motor
  for (let i = 0; i < 20; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'reclutat', 'el motor guanya a l\'estat de l\'actor');
  ent.anim = ANIM.REPOS; ent.dades.estat = 'reclutat';
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 30, ent);
  igual(t.reclutat, true, 'en guanyar, reclutat');
  igual(t.postura, 'repos', 'reclutat: torna al repòs, content');
  igual(t.garrot, 'espatla', 'reclutat: garrot a l\'espatla');
  // fora: l'actor posa visible=false i el motor deixa de pintar-lo; si el model encara rep tics, no ha de petar
  const u = T.crearTombatossals();
  const e2 = { anim: ANIM.REPOS, visible: false, dades: { valentia: 0, valentiaMax: 100, impactes: [], estat: 'fora', fora: true,
    visible: false, fugida: { tipus: 'porta', confirmada: true, bloquejada: false } } };
  for (let i = 0; i < 20; i++) u.actualitzar(1 / 30, e2);
  cert(senseNaN(u.objecte), 'fora: sense NaN');
  igual(u.postura, 'repos', 'fora: res especial, no es veu');
  t.destruir(); u.destruir();
});

prova('Tombatossals 2.0.3 · anti-lliscament (provat al navegador amb el B15-02 v3.1): si l\'actor ja corre, el sobresalt s\'acaba i les cames es mouen', () => {
  igual(T.VERSIO_TOMBATOSSALS, '2.0.3');
  cert(T.LLISCA_MAX > 0 && T.LLISCA_MAX <= 0.5, 'LLISCA_MAX raonable');
  const VEL = 1.6;                                            // VELOCITAT_FUGIDA del B15-02 v3.1 (caselles/s)
  const impacte = (ent, id) => {
    ent.dades.valentia = 0; ent.dades.estat = 'fugint'; ent.dades.impactes.push({ id, potencia: 1000 });
    ent.dades.fugida = { tipus: 'porta', desti: { x: 16, z: 28 }, motiu: 'camí lliure', confirmada: false, bloquejada: false, decidit: 0, recalculs: 0 };
  };
  const nou = () => ({ x: 10.5, z: 13.5, anim: ANIM.REPOS, visible: true, dades: { valentia: 100, valentiaMax: 100, impactes: [], estat: 'dret' } });
  // 1) ×1 i ×5: l'actor v3.1 fuig en el mateix tic de l'impacte
  for (const factor of [1, 5]) {
    const t = T.crearTombatossals(); const ent = nou();
    for (let i = 0; i < 10; i++) t.actualitzar(1 / 30, ent);
    igual(t.postura, 'repos', `×${factor}: dret → repòs`);
    impacte(ent, `masclet-${factor}`);
    const pas = factor * VEL / 30;
    let llisca = 0, aturatVist = false, tFugint = null;
    for (let i = 1; i <= 60; i++) {
      ent.z += pas; t.actualitzar(1 / 30, ent);
      if (t.postura === 'aturat') { aturatVist = true; llisca += pas; }
      if (t.postura === 'fugint' && tFugint === null) tFugint = i / 30;
    }
    cert(aturatVist, `×${factor}: hi ha sobresalt (un instant)`);
    cert(tFugint !== null && tFugint <= 0.3, `×${factor}: corre abans de 0,3 s (${tFugint})`);
    cert(llisca <= T.LLISCA_MAX + pas + 1e-9, `×${factor}: ha lliscat ${llisca.toFixed(3)} ≤ LLISCA_MAX + un pas (2.0.2: ${(factor * VEL * 1.6).toFixed(2)})`);
    igual(t.postura, 'fugint', `×${factor}: acaba fugint`);
    cert(senseNaN(t.objecte), `×${factor}: sense NaN`);
    t.destruir();
  }
  // 2) si l'actor no es mou (pausa de sobresalt, o fugida bloquejada), el sobresalt dura els 1,6 s sencers
  const u = T.crearTombatossals(); const e2 = nou();
  for (let i = 0; i < 5; i++) u.actualitzar(1 / 30, e2);
  impacte(e2, 'masclet-quiet');
  let nAturat = 0;
  for (let i = 0; i < 60; i++) { u.actualitzar(1 / 30, e2); if (u.postura === 'aturat') nAturat++; }
  cert(Math.abs(nAturat / 30 - 1.6) <= 0.07, `quiet: el sobresalt dura 1,6 s (${(nAturat / 30).toFixed(2)})`);
  igual(u.postura, 'fugint', 'quiet: després del sobresalt, fuig');
  // 3) un teletransport (salt > 3 caselles) no compta com a lliscar
  const v = T.crearTombatossals(); const e3 = nou();
  for (let i = 0; i < 5; i++) v.actualitzar(1 / 30, e3);
  impacte(e3, 'masclet-salt');
  v.actualitzar(1 / 30, e3); e3.x += 5; v.actualitzar(1 / 30, e3);
  igual(v.postura, 'aturat', 'teletransport: el sobresalt continua');
  // 4) aturar() explícit (vinyetes B17, fitxa) no es retalla encara que l'entitat es moga
  const w = T.crearTombatossals(); const e4 = { x: 0, z: 0, anim: ANIM.CAMINAR, dades: {} };
  w.actualitzar(1 / 30, e4);
  w.aturar({ durada: 1.0 });
  let n4 = 0; for (let i = 0; i < 24; i++) { e4.x += 0.1; w.actualitzar(1 / 30, e4); if (w.postura === 'aturat') n4++; }
  igual(n4, 24, 'aturar() explícit: 0,8 s quiet encara que es moga');
  u.destruir(); v.destruir(); w.destruir();
});

/* ───────────── Pasqualet ───────────── */

prova('Tombatossals 2.0.1 i l\'actor B15-02: dades.estat «fugint» → fuig espantat; «reclutat» → somriu', () => {
  const t = T.crearTombatossals();
  // la forma d'entitat de B15-02 (CAIXA): anim sempre REPOS, l'estat a dades
  const ent = { anim: ANIM.REPOS, dades: { valentia: 100, valentiaMax: 100, impactes: [], estat: 'dret' } };
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'repos', 'dret + REPOS → repòs');
  ent.dades.estat = 'fugint';
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'fugint', 'fugint → fuig encara que anim siga REPOS');
  igual(t.expressio, 'ai', 'fuig amb cara d\'espant');
  cert(senseNaN(t.objecte), 'sense NaN fugint');
  ent.anim = ANIM.ESTABORNIT;                              // si el motor mana una altra cosa, mana el motor
  for (let i = 0; i < 20; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'aturat', 'estabornit guanya a fugint');
  ent.anim = ANIM.REPOS; ent.dades.estat = 'alCau';
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'aturat', '2.0.2: al Cau s\'amaga espantat (la 2.0.1 l\'hi deixava en repòs)');
  igual(t.reclutat, false, 'al Cau encara no és reclutat');
  ent.dades.estat = 'reclutat';
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 30, ent);
  igual(t.reclutat, true, 'reclutat');
  igual(t.garrot, 'espatla', 'reclutat porta el garrot a l\'espatla');
  // ANIM.FUGIR sense actor també fuig espantat; CORRER continua sent córrer
  const u = T.crearTombatossals();
  for (let i = 0; i < 20; i++) u.actualitzar(1 / 30, { anim: ANIM.FUGIR });
  igual(u.postura, 'fugint');
  for (let i = 0; i < 20; i++) u.actualitzar(1 / 30, { anim: ANIM.CORRER });
  igual(u.postura, 'correr');
  t.destruir(); u.destruir();
});

prova('Tombatossals 2.0.1 i l\'actor B15-02: cada impacte de pirotècnia nou el fa tapar-se les orelles', () => {
  const t = T.crearTombatossals();
  const ent = { anim: ANIM.REPOS, dades: { valentia: 100, valentiaMax: 100, impactes: [], estat: 'dret' } };
  for (let i = 0; i < 10; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'repos', 'sense impactes, repòs');
  ent.dades.impactes.push('masclet-1');                     // un id per activació (B15-01)
  t.actualitzar(1 / 30, ent);
  igual(t.postura, 'aturat', 'l\'impacte nou l\'atura de colp');
  for (let i = 0; i < 20; i++) t.actualitzar(1 / 30, ent);  // 0,7 s
  const q = t.punts();
  cert(q.maEsq.distanceTo(q.orellaEsq) < 0.16 && q.maDreta.distanceTo(q.orellaDreta) < 0.16, 'les mans a les orelles');
  for (let i = 0; i < 40; i++) t.actualitzar(1 / 30, ent);  // +1,3 s: ja ha passat 1,6 s
  igual(t.postura, 'repos', 'passat el sust, torna al que mana l\'estat');
  ent.dades.impactes.push('traca-2'); ent.dades.estat = 'fugint';   // valentia a 0: impacte i fugida
  t.actualitzar(1 / 30, ent);
  igual(t.postura, 'aturat', 'primer es tapa les orelles');
  for (let i = 0; i < 70; i++) t.actualitzar(1 / 30, ent);
  igual(t.postura, 'fugint', 'després fuig');
  for (let i = 0; i < 30; i++) t.actualitzar(1 / 30, ent);  // sense impactes nous no es torna a aturar
  igual(t.postura, 'fugint');
  t.destruir();
});

prova('Pasqualet: v2.0.0, constants i API (posar, ballar, espantar, fugir)', () => {
  igual(Q.VERSIO_PASQUALET, '2.0.0');
  igual(Q.POSTURES_PASQUALET.join(','), 'ballar,espantat,fugint');
  const p = Q.crearPasqualet();
  for (const f of ['actualitzar', 'posar', 'ballar', 'espantar', 'fugir', 'forcar', 'flash', 'destruir', 'alliberar']) {
    igual(typeof p[f], 'function', f);
  }
  igual(p.alcada, Q.ALCADA_PASQUALET);
  igual(p.radi, Q.RADI_PASQUALET);
  igual(typeof Q.default.crearPasqualet, 'function');
  p.destruir();
});

prova('Pasqualet: alçada ≈ ALCADA (±4 %), més alt que el Papa i la vora dins del radi', () => {
  const p = Q.crearPasqualet();
  const b = caixaVisible(p.objecte);
  cert(Math.abs(b.max.y - Q.ALCADA_PASQUALET) / Q.ALCADA_PASQUALET < 0.04, `alçada ${b.max.y.toFixed(3)}`);
  cert(b.min.y > -0.01 && b.min.y < 0.02, 'al sòl');
  cert(b.max.y / ALT_PAPA > 1.4, 'és un gegant al costat del Papa');
  const mig = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z);
  cert(mig <= Q.RADI_PASQUALET + 0.02, `la vora (${mig.toFixed(3)}) dins del radi`);
  const n = tris(p.objecte);
  cert(n > 2000 && n <= 6500, `${n} triangles`);
  p.destruir();
});

prova('Pasqualet: el faldó amaga el portador (només es veuen les espardenyes)', () => {
  for (const [nom, f] of [['repos', 0], ['caminar', 0.25], ['caminar', 0.75]]) {
    const p = Q.crearPasqualet();
    p.posar(nom, f);
    const faldo = caixaVisible(p.parts.faldo);
    cert(faldo.min.y < 0.10, `la vora arriba avall (${faldo.min.y.toFixed(3)})`);
    const v = new THREE.Vector3();
    let fora = 0;
    p.parts.portador.traverse((o) => {
      if (!o.isMesh) return;
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
        if (v.y < faldo.min.y + 0.02) continue;
        const r = Math.hypot(v.x, v.z);
        const rFaldo = 0.44 - (v.y - 0.07) * (0.25 / 1.45);
        if (r > rFaldo - 0.01 || v.y > 1.45) fora++;
      }
    });
    igual(fora, 0, `${nom}: vèrtexs del portador fora del faldó`);
    p.destruir();
  }
});

prova('Pasqualet ballant: gira, el faldó s\'obri en campana i els braços volen', () => {
  const p = Q.crearPasqualet();
  const vora0 = caixaVisible(p.parts.faldo).getSize(new THREE.Vector3()).x / 2;
  let gir = 0;
  let anterior = p.parts.gir.rotation.y;
  for (let i = 0; i < 90; i++) {
    p.actualitzar(1 / 60, { anim: ANIM.CELEBRAR });
    const a = p.parts.gir.rotation.y;
    gir += ((a - anterior) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    anterior = a;
  }
  igual(p.postura, 'ballar');
  cert(gir > 3, `ha girat ${gir.toFixed(2)} rad en 1,5 s`);
  const vora = caixaVisible(p.parts.faldo).getSize(new THREE.Vector3()).x / 2;
  cert(vora > vora0 * 1.2, `faldó obert: ${vora0.toFixed(3)} → ${vora.toFixed(3)}`);
  const e = p.estat.bracos;
  cert(e.esq.rz > 0.8 && e.dret.rz < -0.8, `braços alçats (${e.esq.rz.toFixed(2)}, ${e.dret.rz.toFixed(2)})`);
  for (let i = 0; i < 120; i++) p.actualitzar(1 / 60, { anim: ANIM.REPOS });
  cert(Math.abs(Math.sin(p.parts.gir.rotation.y)) < 0.05 && Math.cos(p.parts.gir.rotation.y) > 0, 'en parar torna a mirar al davant');
  p.destruir();
});

prova('Pasqualet espantat i fugint: boca en «O», ulls d\'espant; arrere i avant', () => {
  const p = Q.crearPasqualet();
  p.posar('espantat', 0.2);
  igual(p.expressio, 'espant');
  cert(p.parts.boques.o.visible && !p.parts.boques.riu.visible, 'boca en O');
  cert(p.parts.figura.rotation.x < -0.15, 'espantat: s\'inclina arrere');
  cert(p.estat.bracos.esq.rx < -1.5, 'espantat: braços amunt');
  p.posar('fugint', 0.2);
  igual(p.expressio, 'espant');
  cert(p.parts.figura.rotation.x > 0.15, 'fugint: s\'inclina avant');
  cert(p.estat.bracos.esq.rx > 0.6, 'fugint: braços arrere');
  cert(p.estat.faldo.lagZ < -0.05, 'fugint: el faldó arrossega');
  p.posar('repos');
  igual(p.expressio, 'riu');
  p.destruir();
});

prova('Pasqualet: el motor mana (fugir → fugint, ferit → espantat, estabornit → congelat)', () => {
  const p = Q.crearPasqualet();
  for (const [anim, esperat] of [[ANIM.FUGIR, 'fugint'], [ANIM.CORRER, 'fugint'], [ANIM.FERIT, 'espantat'],
    [ANIM.ESTABORNIT, 'congelat'], [ANIM.ATACAR, 'ballar'], [ANIM.CAMINAR, 'caminar'], [ANIM.DORMIR, 'repos']]) {
    p.actualitzar(1 / 60, { anim });
    igual(p.postura, esperat, anim);
  }
  p.destruir();
});

prova('Pasqualet: cap NaN amb totes les animacions, 3 variants i dt estranys', () => {
  for (let v = 0; v < 3; v++) {
    const p = Q.crearPasqualet({ variant: v });
    let i = 0;
    for (const anim of totesAnims) for (let k = 0; k < 14; k++) p.actualitzar(DTS[(i++) % DTS.length], { anim });
    for (const nom of ['ballar', 'espantat', 'fugint', 'repos', 'caminar', 'congelat']) for (const f of [0, 0.4, 0.9]) p.posar(nom, f);
    cert(senseNaN(p.objecte), `variant ${v} sense NaN`);
    p.destruir();
  }
});

await provaAsync('Pasqualet: ballar(), espantar() i fugir() es resolen', async () => {
  const p = Q.crearPasqualet();
  for (const [f, post] of [['ballar', 'ballar'], ['espantar', 'espantat'], ['fugir', 'fugint']]) {
    const pr = p[f]({ durada: 0.2 });
    p.actualitzar(0.05, {});
    igual(p.postura, post);
    for (let i = 0; i < 6; i++) p.actualitzar(0.05, {});
    await Promise.race([pr, new Promise((_, n) => setTimeout(() => n(new Error(`${f} no es resol`)), 200))]);
  }
  p.destruir();
});

prova('Pasqualet: 3 variants distintes i destruir allibera tot', () => {
  const cols = [0, 1, 2].map((v) => {
    const p = Q.crearPasqualet({ variant: v });
    const c = p.objecte.getObjectByName('pasq_tors').geometry.attributes.color.array;
    let s = 0; for (let i = 0; i < c.length; i++) s += c[i] * ((i % 3) + 1);
    p.destruir();
    return s / c.length;
  });
  cert(new Set(cols.map((x) => x.toFixed(4))).size === 3, 'colors distints');
  const p = Q.crearPasqualet({}, { monstres: { pasqualet: { alcada: 1.26 } } });
  cert(Math.abs(caixaVisible(p.objecte).max.y - 1.26) < 0.06, 'equilibri.monstres.pasqualet.alcada reescala');
  const geoms = new Set();
  p.objecte.traverse((o) => { if (o.isMesh) geoms.add(o.geometry); });
  let n = 0;
  for (const g of geoms) g.addEventListener('dispose', () => n++);
  p.alliberar();
  igual(n, geoms.size);
});

resum();
