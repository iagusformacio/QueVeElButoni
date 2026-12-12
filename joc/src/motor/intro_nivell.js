/**
 * intro_nivell.js — el reproductor de les intros per nivell (B17)
 * ==============================================================
 * Quatre vinyetes per nivell, **amb paral·laxi de veritat**: tres capes pintades a banda
 * (`src/art/vinyetes_intro.js`) que es mouen a velocitats distintes — el cel quasi quiet, el
 * poble a mitges, el personatge més de pressa — i un Ken Burns lent a sobre.
 *
 *   import { crearIntroNivell } from './src/motor/intro_nivell.js';
 *   const intro = crearIntroNivell(ctx);
 *   await intro.reproduir('peniscola');     // i el joc entra en 3D quan resol
 *
 * · Es pot **saltar** amb el botó, amb Esc, amb un clic o amb `intro.saltar()`.
 * · El text viu a `dades/textos_intro.json` (clau `intro.<nivell>.<n>`), i si `textos_va.json`
 *   té la mateixa clau, mana eixa. El guió (durades, veus, pistes) viu a `dades/intro_nivells.json`.
 * · Emet `EV.MUSICA {pista}` en començar, `EV.SO {nom}` a cada vinyeta i `EV.INTRO_ACABADA
 *   {motiu}` en acabar (o `{motiu:'saltada'}` si es salta).
 * · **No toca el motor**: només afig un overlay al DOM i el lleva en acabar.
 *
 * Propietari: CAIXA · contracte 1.1.0 · versió 17.0.0.
 */
import { EV } from '../nucli/contracte.js';
import { pintarCapa, NIVELLS_INTRO, VERSIO_VINYETES_INTRO } from '../art/vinyetes_intro.js';

export const VERSIO_INTRO_NIVELL = '17.0.0';

/** Mides de les vinyetes (16:10, com la finestra del joc). */
export const AMPLE_VINYETA = 1264;
export const ALT_VINYETA = 790;

/** Guió de reserva, per si el fetch del JSON falla (el joc mai es queda sense intro). */
const GUIÓ_RESERVA = Object.freeze({
  transicio: 0.9,
  nivells: Object.fromEntries(NIVELLS_INTRO.map((id, i) => [id, {
    nom: ['Morella', 'Peníscola', 'Castelló', 'Vila-real'][i], num: i, musica: 'calma',
    vinyetes: [0, 1, 2, 3].map((n) => ({ vinyeta: n, durada: 6, clau: `intro.${id}.${n}`, veu: 'narradora', so: null })),
  }])),
});

/** Textos de reserva (els mateixos que `dades/textos_intro.json`). */
const TEXTOS_RESERVA = Object.freeze({
  'intro.morella.0': "Morella, la nit de Tots Sants. El castell vetla i les pedres tenen fred.",
  'intro.peniscola.2': "Els tretze sustos: tretze xiquets, tretze caramels, tretze nits sense dormir.",
});

const CSS = `
#intro_b17{position:fixed;inset:0;z-index:9400;background:#05070a;overflow:hidden;
  font-family:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;color:#f3ead9;
  animation:ib17_in .5s ease both}
#intro_b17.ib_sortida{animation:ib17_out .55s ease both}
@keyframes ib17_in{from{opacity:0}to{opacity:1}}
@keyframes ib17_out{from{opacity:1}to{opacity:0}}
#intro_b17 .ib_llit{position:absolute;inset:0;display:grid;place-items:center}
#intro_b17 .ib_marc{position:relative;width:100%;height:100%;overflow:hidden}
#intro_b17 canvas.ib_capa{position:absolute;inset:0;width:100%;height:100%;display:block}
#intro_b17 .ib_text{position:absolute;left:0;right:0;bottom:0;padding:26px clamp(20px,6vw,90px) 40px;
  background:linear-gradient(to top,rgba(4,6,9,.92) 0%,rgba(4,6,9,.72) 46%,rgba(4,6,9,0) 100%);
  font-size:clamp(17px,1.65vw,26px);line-height:1.42;text-shadow:0 2px 10px rgba(0,0,0,.65);
  opacity:0;transform:translateY(12px)}
#intro_b17 .ib_text.ib_dins{animation:ib17_text .85s ease .35s both}
@keyframes ib17_text{to{opacity:1;transform:none}}
#intro_b17 .ib_titol{position:absolute;left:clamp(20px,6vw,90px);top:clamp(16px,4vh,42px);
  font-size:clamp(13px,1.1vw,17px);letter-spacing:.22em;text-transform:uppercase;opacity:.7}
#intro_b17 .ib_punts{position:absolute;left:50%;transform:translateX(-50%);bottom:16px;display:flex;gap:9px}
#intro_b17 .ib_punts i{width:26px;height:3px;border-radius:2px;background:rgba(243,234,217,.22)}
#intro_b17 .ib_punts i.ib_actiu{background:rgba(217,164,65,.95)}
#intro_b17 .ib_salta{position:absolute;right:clamp(14px,3vw,32px);top:clamp(12px,3vh,28px);
  font:inherit;font-size:14px;padding:7px 14px;border-radius:999px;cursor:pointer;
  color:#f3ead9;background:rgba(12,16,22,.62);border:1px solid rgba(243,234,217,.28);
  backdrop-filter:blur(3px)}
#intro_b17 .ib_salta:hover{background:rgba(28,34,44,.85)}
@media (pointer:coarse){#intro_b17 .ib_salta{min-width:44px;min-height:44px}}
#intro_b17 .ib_veu{position:absolute;right:clamp(14px,3vw,32px);bottom:14px;font-size:12px;opacity:.5}
`;

/** Espera `ms` mil·lisegons, però amb un temporitzador cancel·lable. */
function espera(ctx, ms) {
  return new Promise((res) => {
    const id = setTimeout(res, ms);
    ctx.ajornaments.add(id);
  });
}

/**
 * @param {object} ctx el `ctx` del joc (només se'n usa `bus`; opcional)
 * @param {{contenidor?:HTMLElement, log?:Function, vegades?:number}} [opcions]
 */
export function crearIntroNivell(ctx = {}, opcions = {}) {
  const bus = ctx.bus ?? null;
  const log = opcions.log ?? ctx.log ?? (() => {});
  const contenidor = opcions.contenidor ?? (typeof document !== 'undefined' ? document.body : null);

  const ESTAT = {
    versio: VERSIO_INTRO_NIVELL,
    vinyetes_versio: VERSIO_VINYETES_INTRO,
    guió: null,
    textos: {},
    oberta: false,
    nivell: null,
    vinyeta: 0,
    temps: 0,
    vegades: {},                 // quantes voltes s'ha vist cada nivell
    saltades: 0,
    acabades: 0,
    errors: [],
  };

  let dom = null;                // { arrel, capes:[3], text, titol, punts:[4], salta }
  let guio = GUIÓ_RESERVA;
  let textos = { ...TEXTOS_RESERVA };
  let cancel = null;             // { salta:boolean }
  const temporitzadors = new Set();
  ctx.ajornaments = { add: (id) => temporitzadors.add(id) };

  /* ── càrrega de dades ─────────────────────────────────────────────────── */

  async function carregar() {
    // textos: primer textos_va.json (mana FETS), després textos_intro.json
    for (const [fitxer, desti] of [['../../dades/textos_va.json', 'va'], ['../../dades/textos_intro.json', 'intro']]) {
      try {
        const url = new URL(fitxer, import.meta.url).href;
        const r = await fetch(url);
        if (!r.ok) continue;
        const d = await r.json();
        for (const [k, v] of Object.entries(d)) {
          if (!k.startsWith('intro.') || typeof v !== 'string') continue;
          // textos_va.json mana: si ja hi és (perquè és el primer), no el sobreescriu el segon
          if (desti === 'va') textos[k] = v;
          else if (!(k in textos)) textos[k] = v;
        }
      } catch (e) { ESTAT.errors.push(`${fitxer}: ${e?.message ?? e}`); }
    }
    try {
      const url = new URL('../../dades/intro_nivells.json', import.meta.url).href;
      const r = await fetch(url);
      if (r.ok) {
        const d = await r.json();
        if (d?.nivells && typeof d.nivells === 'object') {
          guio = { transicio: Number(d.transicio) || 0.9, nivells: d.nivells };
        }
      }
    } catch (e) { ESTAT.errors.push(`intro_nivells.json: ${e?.message ?? e}`); }
    ESTAT.guió = guio;
    ESTAT.textos = textos;
    return guio;
  }

  /* ── el text d'una vinyeta ────────────────────────────────────────────── */

  function textDe(nivell, vinyeta) {
    const clau = vinyeta?.clau ?? `intro.${nivell}.${vinyeta?.vinyeta ?? 0}`;
    return textos[clau] ?? textDeReserva(nivell, vinyeta?.vinyeta ?? 0);
  }

  function textDeReserva(nivell, n) {
    const nom = (guio.nivells?.[nivell]?.nom ?? nivell).split('·')[0].trim();
    const reserves = [
      `${nom}, de nit. Alguna cosa s'amaga entre les pedres.`,
      `Un personatge eixirà a la llum quan menys ho esperem.`,
      `Els xiquets ho han sentit a dir i no es volen quedar sense caramels.`,
      `La Perola és l'últim que tenim. Defensa-la.`,
    ];
    return reserves[n] ?? reserves[0];
  }

  /* ── el DOM ───────────────────────────────────────────────────────────── */

  function muntarDom() {
    if (dom || !contenidor?.appendChild) return dom;
    if (typeof document.getElementById === 'function' && !document.getElementById('estil_intro_b17')) {
      const st = document.createElement('style');
      st.id = 'estil_intro_b17';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    const arrel = document.createElement('div');
    arrel.id = 'intro_b17';
    arrel.innerHTML = `
      <div class="ib_llit"><div class="ib_marc">
        <canvas class="ib_capa" data-capa="fons"></canvas>
        <canvas class="ib_capa" data-capa="mig"></canvas>
        <canvas class="ib_capa" data-capa="davant"></canvas>
        <div class="ib_titol"></div>
        <div class="ib_text"></div>
        <div class="ib_punts">${'<i></i>'.repeat(4)}</div>
        <div class="ib_veu"></div>
        <button class="ib_salta" type="button">Saltar ⏭</button>
      </div></div>`;
    contenidor.appendChild(arrel);
    const capes = [...arrel.querySelectorAll('canvas.ib_capa')];
    dom = {
      arrel,
      capes,
      text: arrel.querySelector('.ib_text'),
      titol: arrel.querySelector('.ib_titol'),
      punts: [...arrel.querySelectorAll('.ib_punts i')],
      veu: arrel.querySelector('.ib_veu'),
      salta: arrel.querySelector('.ib_salta'),
    };
    dom.salta.addEventListener('click', (e) => { e.stopPropagation(); saltar(); });
    arrel.addEventListener('click', () => saltar());
    const tecles = (e) => { if (e.key === 'Escape') saltar(); };
    document.addEventListener('keydown', tecles);
    dom.llevarTecles = () => document.removeEventListener('keydown', tecles);
    for (const c of capes) { c.width = AMPLE_VINYETA; c.height = ALT_VINYETA; }
    return dom;
  }

  function midaMatriu() {
    // la relació de la finestra, per a que les vinyetes 16:10 s'adapten sense deformar-se
    if (typeof window === 'undefined') return { w: AMPLE_VINYETA, h: ALT_VINYETA };
    const rel = window.innerWidth / Math.max(1, window.innerHeight);
    const relV = AMPLE_VINYETA / ALT_VINYETA;
    if (rel > relV) return { w: Math.round(ALT_VINYETA * rel), h: ALT_VINYETA };
    return { w: AMPLE_VINYETA, h: Math.round(AMPLE_VINYETA / Math.max(0.2, rel)) };
  }

  function pintarVinyetaActual() {
    if (!dom) return;
    const { w, h } = midaMatriu();
    const nv = ESTAT.nivell;
    const n = ESTAT.vinyeta;
    ['fons', 'mig', 'davant'].forEach((capa, i) => {
      const c = dom.capes[i];
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      try { pintarCapa(c, { nivell: nv, vinyeta: n, capa, w, h }); } catch (e) { ESTAT.errors.push(String(e?.message ?? e)); }
    });
    dom.text.classList.remove('ib_dins');
    dom.text.textContent = textDe(nv, guio.nivells?.[nv]?.vinyetes?.[n] ?? { vinyeta: n });
    // reiniciar l'animació del text
    void dom.text.offsetWidth;
    dom.text.classList.add('ib_dins');
    dom.punts.forEach((p, i) => p.classList.toggle('ib_actiu', i === n));
    const vy = guio.nivells?.[nv]?.vinyetes?.[n];
    dom.veu.textContent = vy?.veu ? `veu: ${vy.veu}` : '';
  }

  /* ── el paral·laxi ────────────────────────────────────────────────────── */

  let anim = null;
  let tInici = 0;

  function animar() {
    if (!dom) return;
    if (typeof requestAnimationFrame !== 'function') return;
    const pas = (ara) => {
      if (!ESTAT.oberta || !dom) return;
      const t = (ara - tInici) / 1000;
      ESTAT.temps = t;
      // cada capa a la seua velocitat; el davant també creix un poc (Ken Burns)
      const capes = dom.capes;
      const deriva = Math.sin(t * 0.22) * 0.006;
      const zooms = [1.03 + t * 0.0022, 1.06 + t * 0.0040, 1.10 + t * 0.0062];
      const dx = [deriva * 1.0, deriva * 2.6, deriva * 5.2];
      capes.forEach((c, i) => {
        c.style.transformOrigin = '50% 62%';
        c.style.transform = `translate3d(${(dx[i] * 100).toFixed(2)}%,${(deriva * i * 40).toFixed(2)}%,0) scale(${zooms[i].toFixed(4)})`;
        c.style.opacity = i === 0 ? '1' : '1';
        c.style.filter = i === 2 ? 'drop-shadow(0 6px 18px rgba(0,0,0,.45))' : 'none';
      });
      anim = requestAnimationFrame(pas);
    };
    tInici = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    anim = requestAnimationFrame(pas);
  }

  function pararAnim() {
    if (anim != null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(anim);
    anim = null;
  }

  /* ── reproduir ────────────────────────────────────────────────────────── */

  /**
   * Reproduïx la intro d'un nivell.
   * @param {'morella'|'peniscola'|'castello'|'vilareal'} idNivell
   * @param {{saltar?:boolean}} [opcions]
   * @returns {Promise<{nivell:string, vinyetes:number, saltada:boolean, durada:number}>}
   */
  async function reproduir(idNivell, opcionsRepro = {}) {
    const id = NIVELLS_INTRO.includes(idNivell) ? idNivell : 'morella';
    if (!ESTAT.guió) await carregar();
    const pla = guio.nivells?.[id];
    if (!pla) { ESTAT.errors.push(`nivell desconegut: ${id}`); return { nivell: id, vinyetes: 0, saltada: true, durada: 0 }; }
    muntarDom();
    ESTAT.oberta = true;
    ESTAT.nivell = id;
    ESTAT.vinyeta = 0;
    ESTAT.temps = 0;
    ESTAT.vegades[id] = (ESTAT.vegades[id] ?? 0) + 1;
    cancel = { salta: !!opcionsRepro.saltar };
    if (dom) { dom.arrel.classList.remove('ib_sortida'); dom.arrel.style.display = ''; }
    bus?.emit?.(EV.MUSICA, { pista: pla.musica ?? 'calma' });

    const durada = pla.vinyetes.reduce((s, v) => s + (Number(v.durada) || 6), 0);
    let vinyetesVistes = 0;

    for (let n = 0; n < pla.vinyetes.length; n++) {
      if (cancel.salta) break;
      ESTAT.vinyeta = n;
      pintarVinyetaActual();
      const vy = pla.vinyetes[n];
      bus?.emit?.(EV.SO, { nom: vy.so ?? `intro_${id}`, volum: 0.7 });
      vinyetesVistes = n + 1;
      const ms = Math.max(250, (Number(vy.durada) || 6) * 1000);
      const tros = 60;
      for (let passat = 0; passat < ms && !cancel.salta; passat += tros) {
        // eslint-disable-next-line no-await-in-loop
        await espera({ ajornaments: temporitzadors }, Math.min(tros, ms - passat));
      }
      if (cancel.salta) break;
    }

    const saltada = !!cancel.salta;
    if (dom) dom.arrel.classList.add('ib_sortida');
    await espera({ ajornaments: temporitzadors }, 560);
    if (dom) { dom.arrel.style.display = 'none'; dom.arrel.classList.remove('ib_sortida'); }
    pararAnim();
    ESTAT.oberta = false;
    if (saltada) ESTAT.saltades++; else ESTAT.acabades++;
    bus?.emit?.(EV.INTRO_ACABADA, { motiu: saltada ? 'saltada' : id, nivell: id });
    return { nivell: id, vinyetes: vinyetesVistes, saltada, durada };
  }

  /** Salta la intro que estiga en marxa (i resol el `reproduir`). */
  function saltar() { if (cancel) cancel.salta = true; }

  /** Xifres per al porter. */
  function estadistiques() {
    const nv = guio.nivells ?? {};
    return {
      versio: VERSIO_INTRO_NIVELL,
      nivells: Object.keys(nv),
      vinyetes: Object.values(nv).reduce((s, v) => s + (v.vinyetes?.length ?? 0), 0),
      durades: Object.fromEntries(Object.entries(nv).map(([k, v]) => [k, v.vinyetes.reduce((s, x) => s + x.durada, 0)])),
      textos: Object.keys(textos).length,
      vegades: { ...ESTAT.vegades },
      saltades: ESTAT.saltades,
      acabades: ESTAT.acabades,
      errors: ESTAT.errors,
    };
  }

  function destruir() {
    pararAnim();
    for (const id of temporitzadors) clearTimeout(id);
    temporitzadors.clear();
    if (dom) {
      dom.llevarTecles?.();
      dom.arrel.remove?.();
      dom = null;
    }
    ESTAT.oberta = false;
  }

  // el paral·laxi arranca quan es munta la primera vinyeta
  const reproduirAmbAnim = async (id, o) => { const p = reproduir(id, o); animar(); return p; };

  return {
    versio: VERSIO_INTRO_NIVELL,
    carregar,
    reproduir: reproduirAmbAnim,
    saltar,
    estadistiques,
    destruir,
    estat: ESTAT,
    textDe,
  };
}

export default crearIntroNivell;
export const MODUL_INTRO_NIVELL = Object.freeze({ id: 'motor.intro_nivell', contracte: '1.1.0' });
