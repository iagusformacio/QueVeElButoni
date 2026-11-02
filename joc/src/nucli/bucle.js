/**
 * Bucle principal. Propietari: COORDINADOR.
 *
 * Cada mòdul pot exportar aquests ganxos (tots opcionals):
 *   init(ctx)            una vegada, en ordre, abans de començar (pot ser async)
 *   tick(dt, ctx)        simulació a 20 Hz (dt = DT_FIX). NO es crida en pausa ni fora de la fase JOC.
 *   frame(dt, ctx)       cada fotograma, sempre (dt real en segons, màxim 0,1)
 *   render(ctx)          després de tots els frame(); només el MOTOR el fa servir
 *
 * L'ordre és el de la llista de mòduls que rep (vegeu main.js).
 * El NUCLI avança el rellotge de joc i emet JOC_MINUT i JOC_HORA_EN_PUNT.
 */
import { DT_FIX, SEGONS_PER_MINUT_JOC, HORA_INICI, EV, FASE } from './contracte.js';

const MAX_TICKS_PER_FOTOGRAMA = 8;

export class Bucle {
  constructor(ctx, moduls) {
    this.ctx = ctx;
    this.moduls = moduls;
    this._acumulador = 0;
    this._ultim = 0;
    this._actiu = false;
    this._raf = null;
    this.fps = 0;
    this._fpsComptador = 0;
    this._fpsTemps = 0;
    this._minutAnterior = -1;
  }

  iniciar() {
    if (this._actiu) return;
    this._actiu = true;
    this._ultim = performance.now();
    const pas = (ara) => {
      if (!this._actiu) return;
      this._raf = requestAnimationFrame(pas);
      const dt = Math.min(0.1, (ara - this._ultim) / 1000);
      this._ultim = ara;
      this.pas(dt);
    };
    this._raf = requestAnimationFrame(pas);
  }

  aturar() {
    this._actiu = false;
    if (this._raf) cancelAnimationFrame(this._raf);
  }

  /** Un pas complet (també es fa servir en les proves sense navegador). */
  pas(dt) {
    const { estat } = this.ctx;
    // Simulació
    if (estat.nivell.fase === FASE.JOC && !estat.temps.pausat) {
      this._acumulador += dt * estat.temps.velocitat;
      let n = 0;
      while (this._acumulador >= DT_FIX && n < MAX_TICKS_PER_FOTOGRAMA) {
        this.tick(DT_FIX);
        this._acumulador -= DT_FIX;
        n++;
      }
      if (n === MAX_TICKS_PER_FOTOGRAMA) this._acumulador = 0; // no acumular retard
    }
    // Presentació
    for (const m of this.moduls) this._cridar(m, 'frame', dt);
    for (const m of this.moduls) this._cridar(m, 'render');
    // FPS
    this._fpsComptador++;
    this._fpsTemps += dt;
    if (this._fpsTemps >= 1) { this.fps = this._fpsComptador / this._fpsTemps; this._fpsComptador = 0; this._fpsTemps = 0; }
  }

  /** Un tick de simulació: avança el rellotge i crida tick() de cada mòdul. */
  tick(dt) {
    const { estat, bus } = this.ctx;
    // Rellotge de simulació (T-01 R15): monòton, escalat per la velocitat (els
    // ticks ja venen multiplicats) i clavatl en pausa o fora de la fase JOC, on
    // este `tick()` no es crida. És el que han de fer servir les DURADES
    // (espardenyada, refredaments, icones, terminis). El calendari de nit és
    // `segons`, i el tutorial el clava sense tocar este.
    estat.temps.sim += dt;
    estat.temps.segons += dt;
    const minutsTotals = Math.floor(estat.temps.segons / SEGONS_PER_MINUT_JOC);
    if (minutsTotals !== this._minutAnterior) {
      this._minutAnterior = minutsTotals;
      estat.temps.hora = HORA_INICI + Math.floor(minutsTotals / 60);
      estat.temps.minut = minutsTotals % 60;
      bus.emit(EV.JOC_MINUT, { hora: estat.temps.hora, minut: estat.temps.minut });
      if (estat.temps.minut === 0 && minutsTotals > 0) bus.emit(EV.JOC_HORA_EN_PUNT, { hora: estat.temps.hora });
    }
    for (const m of this.moduls) this._cridar(m, 'tick', dt);
  }

  _cridar(m, ganxo, dt) {
    const fn = m[ganxo];
    if (typeof fn !== 'function') return;
    try {
      if (ganxo === 'render') fn.call(m, this.ctx);
      else fn.call(m, dt, this.ctx);
    } catch (err) {
      // Un mòdul que falla no ha d'aturar el joc: s'avisa una vegada per segon com a molt.
      const ara = performance.now();
      m.__ultimError = m.__ultimError ?? 0;
      if (ara - m.__ultimError > 1000) { m.__ultimError = ara; console.error(`[bucle] error en ${m.id ?? '?'}.${ganxo}:`, err); }
    }
  }
}
