import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import minimapa from '../src/contingut/ui/minimapa.js';
import efectesUi, { crearParticula } from '../src/contingut/ui/efectes_ui.js';
import { EV, BANDOL, CATEGORIA } from '../src/nucli/contracte.js';
import { nouContext } from './arnes.mjs';

const llig = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

test('Minimapa modern · registra pings en onada, alerta i criatura, i marca te-amenaca en directe', () => {
  const ctx = nouContext();
  const classes = new Set();
  const llenc = {
    width: 0,
    height: 0,
    listeners: {},
    getContext: () => ({
      fillStyle: '',
      strokeStyle: '',
      globalAlpha: 1,
      lineWidth: 1,
      fillRect() {},
      strokeRect() {},
      clearRect() {},
      drawImage() {},
      save() {},
      restore() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      fill() {},
      stroke() {},
      arc() {},
      createRadialGradient: () => ({ addColorStop() {} }),
    }),
    addEventListener(ev, fn) { this.listeners[ev] = fn; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 144, height: 144 }),
  };
  const titol = { textContent: '' };
  const amfit = {
    innerHTML: '',
    classList: {
      toggle: (nom, actiu) => (actiu ? classes.add(nom) : classes.delete(nom)),
    },
  };
  ctx.doc = {
    getElementById(id) {
      if (id === 'fets-minimapa') return amfit;
      if (id === 'fets-minimapa-titol') return titol;
      if (id === 'fets-minimapa-llenc') return llenc;
      return null;
    },
    createElement: () => ({ width: 0, height: 0, getContext: () => llenc.getContext() }),
  };

  minimapa.init(ctx);
  assert.equal(classes.has('te-amenaca'), false);

  ctx.bus.emit(EV.ONADA_INICI, { num: 1, nom: 'prova' });
  ctx.bus.emit(EV.ALERTA, { tipus: 'perola', x: 24, z: 24 });
  ctx.bus.emit(EV.CRIATURA_ARRIBA, { id: 1, tipus: 'bubota', primera: true });
  assert.equal(minimapa.pings.length, 3);
  assert.ok(minimapa._alertaPerolaFins > 0);

  // Clic i arrossegament emeten CAMERA_ANAR
  const anar = [];
  ctx.bus.on(EV.CAMERA_ANAR, (d) => anar.push(d));
  minimapa.clic({ clientX: 72, clientY: 72 });
  llenc.listeners.pointerdown?.({ clientX: 36, clientY: 36, pointerId: 1 });
  llenc.listeners.pointermove?.({ clientX: 48, clientY: 48 });
  llenc.listeners.pointerup?.();
  assert.equal(anar.length, 3);

  // Un invasor actiu activa el marcador d'amenaça
  ctx.entitats.crear('xiquet_fantasma', {
    x: 12.5, z: 12.5, bandol: BANDOL.HEROIS, categoria: CATEGORIA.HEROI, vida: 50, vidaMax: 50,
  });
  minimapa.pintar();
  assert.equal(classes.has('te-amenaca'), true);

  // Envelliment dels pings en frame()
  minimapa.frame(2.0);
  assert.equal(minimapa.pings.length, 0);
});

test('Efectes UI · partícules i vinyetes responen a esdeveniments sense trencar sense DOM', () => {
  const p = crearParticula(800, 600, { festa: true });
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));

  const ctx = nouContext();
  efectesUi.init(ctx);

  ctx.bus.emit(EV.ONADA_INICI, { num: 1, nom: 'onada.1' });
  assert.equal(efectesUi.vinyetaTipus, 'onada');
  assert.ok(efectesUi.particules.length >= 18);

  ctx.bus.emit(EV.ALERTA, { tipus: 'perola', x: 24, z: 24 });
  assert.equal(efectesUi.vinyetaTipus, 'perill');

  ctx.bus.emit(EV.RECERCA_COMPLETA, { tipus: 'taller' });
  ctx.bus.emit(EV.JOC_FI, { resultat: 'victoria' });
  assert.ok(efectesUi.particules.length >= 60);

  efectesUi.frame(0.5);
  efectesUi.frame(2.5);
  assert.equal(efectesUi.vinyetaTipus, null);
});

test('Estils moderns · estils.css conté glassmorphism, animacions FX i prefers-reduced-motion', () => {
  const css = llig('../src/contingut/ui/estils.css');
  assert.match(css, /backdrop-filter:\s*blur\(10px\)/);
  assert.match(css, /\.fets-minimapa\.te-amenaca/);
  assert.match(css, /\.fets-fx-vinyeta--onada/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});
