/**
 * R19.4 · R19-4C · EL MARCADOR DE LA PORTA (un de sol)
 * -------------------------------------------------------------------------
 * La porta d'entrada és per on venen les onades. Al joc hi havia dos senyals
 * alhora —un al món i un al plànol— i els dos polsaven: pareixia que hi havia
 * dos portes. Este mòdul deixïa **un sol element polsant a la pantalla**:
 *
 *   · Si el plànol (minimapa) es veu → la marca viu DINS del plànol, sobre la
 *     casella de la porta, i polsa ella. Al món no hi ha res animat: el dibuix
 *     de la porta (`#porta-onada`, 32×32) és estàtic, un senyal de terreny.
 *   · Si el plànol s'amaga → no queda cap element polsant. El mòdul no en
 *     crea un altre damunt del món: no pot projectar-hi res sense tocar el
 *     motor, i dos senyals és pitjor que un.
 *
 * Propietari: CAIXA. No registra serveis, no definix esdeveniments i no toca
 * `motor/`: viu damunt del DOM del plànol que el motor ja munta.
 *
 * Marcatge que produïx (el pinta `R19-4_porta.css`):
 *
 *   <div class="fets-porta-marcador" data-lloc="minimapa" role="button">
 *     <svg class="fets-porta-ico"><use href="#porta-marcador"/></svg>
 *     <span class="fets-porta-anell" aria-hidden="true"></span>
 *   </div>
 */
import { EV, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

/** Id del marc del plànol (`motor/minimapa.js`). */
const ID_MINIMAPA = 'minimapa_motor';

/** Caselles per defecte del plànol, si no es pot llegir la mida. */
const CASELLES = 48;

/** Porta de seguretat si `nivell.portaHerois` no arriba. */
const PORTA_PER_DEFECTE = Object.freeze({ x: 24, z: 45 });

/** Cada quant es torna a mirar si el plànol s'ha mostrat o amagat (segons). */
const REFRESC = 0.2;

export class PortaMarcador {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    // Convenció del projecte: `ctx.doc` (com hud.js, panells.js, tactil.js…).
    // `ctx.document` es manté com a àlies per si algun context el passa així.
    this.doc = ctx.doc ?? ctx.document ?? (typeof document !== 'undefined' ? document : null);
    this._t = 0;
    this._muntat = false;
    this._visible = false;
    this._escoltats = [];
    this._muntar();
    this._actualitzar(true);
  }

  /* ── dades ──────────────────────────────────────────────────────────── */

  /** Casella de la porta d'entrada, tal com la fa servir `onades.js`. */
  porta() {
    const p = this.ctx.dades?.nivell?.portaHerois;
    if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) return { x: p.x, z: p.z };
    return { ...PORTA_PER_DEFECTE };
  }

  /** L'element del plànol, si el motor ja l'ha muntat. */
  planol() {
    return this.doc?.getElementById?.(ID_MINIMAPA) ?? null;
  }

  /** El plànol es veu? Es mira el CSS, no una còpia de l'estat. */
  planolVisible() {
    const el = this.planol();
    if (!el) return false;
    const estil = this.doc?.defaultView?.getComputedStyle?.(el);
    const display = estil?.display ?? el.style?.display ?? '';
    if (display === 'none') return false;
    const r = el.getBoundingClientRect?.();
    return !!(r && r.width > 0 && r.height > 0);
  }

  /* ── muntatge ───────────────────────────────────────────────────────── */

  _muntar() {
    const d = this.doc;
    if (!d || !d.body) return;
    this.arrel = d.createElement('div');
    this.arrel.className = 'fets-porta-marcador';
    this.arrel.dataset.lloc = 'minimapa';
    this.arrel.setAttribute('role', 'button');
    this.arrel.setAttribute('tabindex', '0');
    this.arrel.setAttribute('aria-label', 'Porta d’entrada: porta-m’hi');
    this.arrel.innerHTML = [
      '<svg class="fets-porta-ico" aria-hidden="true" focusable="false"><use href="#porta-marcador"/></svg>',
      '<span class="fets-porta-anell" aria-hidden="true"></span>',
    ].join('');

    const anar = (e) => {
      e?.preventDefault?.();
      e?.stopPropagation?.();
      this.anarHi();
    };
    this._afegir(this.arrel, 'click', anar);
    this._afegir(this.arrel, 'keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') anar(e);
    });
    this._muntat = true;
  }

  _afegir(el, ev, fn) {
    if (!el?.addEventListener) return;
    el.addEventListener(ev, fn);
    this._escoltats.push(() => el.removeEventListener(ev, fn));
  }

  /** Encaixa el marcador en el plànol: el penja del marc i el col·loca. */
  _encaixar() {
    const planol = this.planol();
    if (!planol || !this.arrel) return false;
    if (this.arrel.parentElement !== planol) planol.appendChild(this.arrel);

    const { x, z } = this.porta();
    const r = planol.getBoundingClientRect?.();
    if (!r || !r.width || !r.height) return false;

    // Les caselles: el plànol pinta un píxel per casella i l'escala amb CSS.
    const casellesX = this.ctx.mapa?.amplada ?? CASELLES;
    const casellesZ = this.ctx.mapa?.alcada ?? CASELLES;
    const cx = (x + 0.5) / casellesX;
    const cz = (z + 0.5) / casellesZ;

    const ample = r.width;
    // El marcador fa unes dues caselles i mitja, amb un mínim llegible.
    const cella = Math.min(ample / casellesX, r.height / casellesZ);
    const mida = Math.max(14, Math.round(cella * 2.5));

    // El contorn del plànol (3 px de farciment) per a no eixir-se'n mai.
    const marge = 3;
    const limit = (v, min, max) => Math.max(min, Math.min(max, v));
    const x0 = limit(Math.round(cx * ample - mida / 2), marge, Math.max(marge, r.width - mida - marge));
    const y0 = limit(Math.round(cz * r.height - mida / 2), marge, Math.max(marge, r.height - mida - marge));

    const estil = this.arrel.style;
    estil.width = `${mida}px`;
    estil.height = `${mida}px`;
    estil.left = `${x0}px`;
    estil.top = `${y0}px`;
    return true;
  }

  /* ── estat ──────────────────────────────────────────────────────────── */

  _actualitzar(forca = false) {
    if (!this._muntat) return;
    const visible = this.planolVisible();
    if (!visible && !forca) {
      // Sense plànol no hi ha marcador: i no n'hi ha dos.
      if (this._visible) this._posar(false);
      return;
    }
    if (visible && !this._encaixar()) return;
    this._posar(visible);
  }

  _posar(visible) {
    this._visible = !!visible;
    if (!this.arrel) return;
    this.arrel.hidden = !visible;
    this.arrel.dataset.lloc = visible ? 'minimapa' : 'cap';
    this.arrel.classList.toggle('polsa', visible);
  }

  /** On viu el marcador ara mateix: `'minimapa'` o `'cap'`. Útil per a provar-ho. */
  lloc() {
    return this._visible ? 'minimapa' : 'cap';
  }

  /** Quants elements polsen a la pantalla. Ha de ser sempre 0 o 1. */
  quantsPolsen() {
    const d = this.doc;
    if (!d?.querySelectorAll) return 0;
    let n = 0;
    for (const el of d.querySelectorAll('.fets-porta-marcador.polsa, .fets-porta-anell')) {
      if (el.hidden || el.closest?.('[hidden]')) continue;
      const estil = d.defaultView?.getComputedStyle?.(el);
      if (estil?.display === 'none' || estil?.visibility === 'hidden') continue;
      if (estil?.animationName && estil.animationName !== 'none') n++;
    }
    return n;
  }

  /** Porta la càmera a la porta (el motor escolta `EV.CAMERA_ANAR`). */
  anarHi() {
    const { x, z } = this.porta();
    this.ctx.bus?.emit?.(EV.CAMERA_ANAR, { x, z, suau: true });
    this.ctx.serveis?.obtenir?.('so')?.reproduir?.('clic');
    return true;
  }

  /** Un tick. Molt barat: mira el CSS cada 0,2 s i prou. */
  tick(dt) {
    this._t -= (dt ?? 0);
    if (this._t > 0) return;
    this._t = REFRESC;
    this._actualitzar();
  }

  dispose() {
    for (const f of this._escoltats) f();
    this._escoltats.length = 0;
    this.arrel?.remove?.();
  }
}

export default {
  id: 'ui.porta_marcador',
  contracte: VERSIO_CONTRACTE,
  init(ctx) {
    const d = ctx.doc ?? ctx.document ?? (typeof document !== 'undefined' ? document : null);
    if (d && !d.getElementById('fets-estils-porta')) {
      const l = d.createElement('link');
      l.id = 'fets-estils-porta';
      l.rel = 'stylesheet';
      l.href = './src/contingut/ui/porta.css';
      d.head?.appendChild(l);
    }
    this.api = new PortaMarcador(ctx);
    return this.api;
  },
  tick(dt) { this.api?.tick(dt); },
  dispose() { this.api?.dispose(); },
};
