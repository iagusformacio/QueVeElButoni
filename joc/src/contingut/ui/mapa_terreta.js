/**
 * B11 · LA PANTALLA DEL MAPA DE LA TERRETA
 * ---------------------------------------------------------------------------
 * Entre el menú i el nivell hi ha un mapa: cinc pobles damunt la costa, quatre
 * que es veuen i un que encara no. El que està guanyat duu el segell de rajola,
 * el que encara no s'ha obert duu cadenat i el que toca ara brilla.
 *
 * Regla d'or d'esta peça: **no inventa res**. Els pobles, l'orde i el que
 * desbloquegen ixen de `dades/campanya.json` (B10, d'ELENA) si hi és; si encara
 * no hi és, s'usa la llista provisional de davall, que és exactament el que diu
 * `BORSA_DETALL.md` per a la campanya. L'avanç (guanyats, reclutats) es pot
 * passar en `dades.progres`, o llegir-lo del servei `joc.campanya` de B10, o
 * dels flags de l'estat: el mòdul no guarda res pel seu compte. Les millors
 * estreles de cada poble també arriben dins d'eixe progrés.
 *
 * Si `recursos/pantalles/mapa_terreta.png` (D01) no hi és —i en el zip de codi
 * no hi és— el fons es dibuixa amb un SVG de la costa, sense cap petició: així
 * la pantalla mai no queda en blanc.
 *
 * Servei: `ui.mapa_terreta`.
 *   init(ctx) · mostrar() · amagar() · pintar(dades) · triar(id) · tancar()
 *   nodes() · estat() · destruir()
 *
 * Integració (una línia en `contingut/index.js`): registrar el mòdul i, si es vol
 * enllaçar amb la intro i el nivell, passar `opcions.enTriar(id)`.
 *
 * Propietari: CAIXA. Contracte 1.1.0. No toca `nucli/` ni `contracte.js`.
 */
import { EV, FASE, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

export const VERSIO_MAPA_TERRETA = '1.1.0';

/**
 * B10-02 · UN SOL ESTAT I UN SOL FOCUS (CAIXA, 1/11/2026)
 * ---------------------------------------------------------------------------
 * El mòdul penja dins `#fets-pantalla`, que és el mateix contenidor on viu el
 * menú. Fins a la 1.0.0, en obrir el mapa el menú es quedava davall, viu i
 * tabulable: dos diàlegs alhora i el Tab se n'anava a «Jugar» del menú de sota.
 * Ara, mentres el mapa és obert:
 *   - els germans del contenidor es tanquen amb `hidden` i `aria-hidden`
 *     (no s'esborren: es tornen a obrir tal com estaven en `amagar()`);
 *   - el marc del mapa rep `tabindex="-1"` i el focus, i en tancar es torna el
 *     focus a qui el tenia.
 * No modifica `menus.js`, i si el DOM és de joguet (proves) tot és opcional i
 * no peta.
 */

export const CONTRACTE_ESPERAT = VERSIO_CONTRACTE;

/** Els cinc pobles, tal com els descriu la borsa (campanya de La Terreta). */
export const POBLES = Object.freeze([
  Object.freeze({ id: 'morella', num: 0, nom: 'Morella', subtitol: 'el Sexenni', x: 16, y: 20, monstre: 'bubota' }),
  Object.freeze({ id: 'peniscola', num: 1, nom: 'Peníscola', subtitol: "l'Ermitana", x: 47, y: 13, monstre: 'bruixa', ajudant: 'papa_luna' }),
  Object.freeze({ id: 'castello', num: 2, nom: 'Castelló', subtitol: 'la Magdalena', x: 55, y: 36, monstre: 'dimoni_xicotet', ajudant: 'tombatossals' }),
  Object.freeze({ id: 'vilareal', num: 3, nom: 'Vila-real', subtitol: 'nit de Reis', x: 34, y: 52, monstre: 'moro_mussa', ajudant: 'pasqualet' }),
  Object.freeze({ id: 'barraca', num: 4, nom: '?', subtitol: '', x: 68, y: 68, ocult: true }),
]);

/** Els estats que pot tindre un poble al mapa. */
export const ESTAT_POBLE = Object.freeze({
  OCULT: 'ocult', BLOQUEJAT: 'bloquejat', OBERT: 'obert', GUANYAT: 'guanyat',
});

const ES_OBERT = new Set([ESTAT_POBLE.OBERT, ESTAT_POBLE.GUANYAT]);

/**
 * L’índex de campanya és la font de veritat de l’orde, el fitxer i els
 * desbloquejos, però no repetix les coordenades de la il·lustració. Sense esta
 * capa, tots els nivells de `dades/nivells/index.json` cauen al 50 %, 50 % i
 * l’últim botó bloquejat tapa el primer que sí que es pot triar.
 */
const REFERENCIA_VISUAL = new Map(POBLES.map((p) => [p.id, p]));

/**
 * Completa només la presentació que l’índex no necessita guardar: posició i
 * subtítol. Un punt central continua sent el recurs segur per a un poble nou
 * que encara no tinga il·lustració registrada.
 * @param {object} poble
 * @returns {{x:number,y:number,nom:string,subtitol:string,monstre:string|null}}
 */
function presentacioPoble(poble = {}) {
  const referencia = REFERENCIA_VISUAL.get(poble.id) ?? null;
  const brut = typeof poble.nom === 'string' && poble.nom.trim()
    ? poble.nom.trim()
    : (referencia?.nom ?? String(poble.id ?? ''));
  const subtitolExplicit = typeof poble.subtitol === 'string' ? poble.subtitol.trim() : '';
  // L’índex actual escriu «Morella · el Sexenni» en una sola propietat; el
  // mapa el separa perquè el nom i el subtítol conserven jerarquia visual.
  const tall = !subtitolExplicit ? brut.match(/^(.+?)\s+·\s+(.+)$/) : null;
  return {
    x: Number.isFinite(poble.x) ? poble.x : (referencia?.x ?? 50),
    y: Number.isFinite(poble.y) ? poble.y : (referencia?.y ?? 50),
    nom: tall?.[1] ?? brut,
    subtitol: subtitolExplicit || tall?.[2] || referencia?.subtitol || '',
    monstre: poble.monstre ?? referencia?.monstre ?? null,
  };
}

/* ─────────────────────────── dades, sense DOM ─────────────────────────── */

/** Llista de textos de reserva: si `textos_va.json` encara no té la clau, mai no ix una clau crua. */
const RESERVA = Object.freeze({
  'mapa.titol': 'La Terreta',
  'mapa.subtitol': 'Cinc pobles, tres nits',
  'mapa.pista': 'Tria un poble per a començar',
  'mapa.bloquejat': 'Encara no hi pots anar',
  'mapa.guanyat': 'Ja el tens',
  'mapa.estrelles': '{n} de 3 estreles',
  'mapa.ocult': 'Algú t’espera',
  'mapa.tornar': 'Tornar',
});

function textDe(t, clau, params) {
  let s = null;
  try { if (typeof t === 'function') s = t(clau, params); } catch { s = null; }
  const base = (typeof s === 'string' && s && s !== clau) ? s : (RESERVA[clau] ?? clau);
  return String(base).replace(/\{(\w+)\}/g, (m, nom) => (params && nom in params ? String(params[nom]) : m));
}

/**
 * L'avanç de la campanya, siga com siga que vinga (array, `{guanyats}` o
 * `{nivells:[…]}`). Sempre torna conjunts: preguntar «ja l'ha guanyat?» és O(1)
 * i no depén de l'orde del JSON.
 */
export function progresNormalitzat(raw) {
  const buit = {
    guanyats: new Set(), reclutats: new Set(), desbloquejats: new Set(),
    estrelles: Object.create(null),
  };
  if (!raw) return buit;
  const llista = (v) => (Array.isArray(v) ? v : (typeof v === 'string' ? [v] : []));
  const font = Array.isArray(raw) ? { guanyats: raw } : (raw ?? {});
  const guanyats = llista(font.guanyats ?? font.nivells);
  const reclutats = llista(font.reclutats);
  const desbloquejats = llista(font.desbloquejats);
  const estrelles = Object.create(null);
  if (font.estrelles && typeof font.estrelles === 'object' && !Array.isArray(font.estrelles)) {
    for (const [id, valor] of Object.entries(font.estrelles)) {
      if (Number.isInteger(valor) && valor >= 1 && valor <= 3) estrelles[id] = valor;
    }
  }
  return {
    guanyats: new Set(guanyats.map((x) => (typeof x === 'string' ? x : x?.id)).filter(Boolean)),
    reclutats: new Set(reclutats.filter((x) => typeof x === 'string')),
    desbloquejats: new Set(desbloquejats.filter((x) => typeof x === 'string')),
    estrelles,
  };
}

/**
 * L'estat de cada poble. Regla: el primer poble (o el que diga `obertInicial`) està
 * obert sempre; els altres s'obrin quan el poble anterior està guanyat o quan el
 * campanya diu que eixe id ja està desbloquejat. Un poble ocult sense descobrir
 * no ensenya ni el nom.
 */
export function nodesMapa({ pobles = POBLES, progres } = {}) {
  const p = progresNormalitzat(progres);
  const llista = (pobles ?? POBLES).filter((n) => n && typeof n.id === 'string');
  return llista.map((n, i) => {
    const anterior = i > 0 ? llista[i - 1].id : null;
    const guanyat = p.guanyats.has(n.id);
    const obert = n.obertInicial === true || i === 0 || (anterior && p.guanyats.has(anterior)) || p.desbloquejats.has(n.id);
    let estat;
    if (guanyat) estat = ESTAT_POBLE.GUANYAT;
    else if (n.ocult && !obert) estat = ESTAT_POBLE.OCULT;
    else if (obert) estat = ESTAT_POBLE.OBERT;
    else estat = ESTAT_POBLE.BLOQUEJAT;
    const visual = presentacioPoble(n);
    return {
      id: n.id,
      num: Number.isInteger(n.num) ? n.num : i,
      nom: estat === ESTAT_POBLE.OCULT ? '?' : visual.nom,
      subtitol: estat === ESTAT_POBLE.OCULT ? '' : visual.subtitol,
      x: visual.x,
      y: visual.y,
      monstre: visual.monstre,
      ajudant: n.ajudant ?? null,
      estrelles: guanyat ? (p.estrelles[n.id] ?? 0) : 0,
      ocult: n.ocult === true,
      obert: ES_OBERT.has(estat),
      guanyat,
      estat,
    };
  });
}

/** Es pot entrar (o tornar a entrar) en este poble? */
export function potEntrar(node) {
  return !!node && ES_OBERT.has(node.estat);
}

/** El poble que toca ara: el primer obert que no està guanyat (o el primer obert). */
export function pobleActual(nodes) {
  const llista = nodes ?? [];
  return llista.find((n) => n.estat === ESTAT_POBLE.OBERT)
    ?? llista.find((n) => ES_OBERT.has(n.estat))
    ?? null;
}

/** El dibuix de la costa, provisional, amb les coordenades del mapa (0..640 × 0..360). */
export const COSTA = Object.freeze({
  amplada: 640,
  altura: 360,
  // OC-07: la costa continua sent la mateixa corba (les proves B11 la
  // comproven), però ara porta cales i caps menuts a dalt i baix.
  cami: 'M 0 360 L 0 150 C 40 130 70 120 96 128 C 128 138 140 168 168 176 '
    + 'C 200 186 214 214 252 216 C 292 218 306 180 340 168 '
    + 'C 372 156 396 128 432 118 C 470 108 486 78 526 70 '
    + 'C 566 62 600 76 640 66 L 640 360 Z',
  mar: 'M 0 0 L 640 0 L 640 66 C 600 76 566 62 526 70 C 486 78 470 108 432 118 '
    + 'C 396 128 372 156 340 168 C 306 180 292 218 252 216 C 214 214 200 186 168 176 '
    + 'C 140 168 128 138 96 128 C 70 120 40 130 0 150 Z',
});

/** Detalls nocturns dibuixats en SVG: cap recurs extern, cap petició. */
const CEL = Object.freeze([
  [38, 24, 1.1], [96, 46, 0.8], [142, 18, 1.4], [212, 38, 0.9], [268, 20, 1.2],
  [326, 44, 0.7], [386, 16, 1.5], [452, 34, 0.9], [512, 18, 1.1], [582, 36, 0.8],
  [618, 12, 1.3], [72, 76, 0.7], [176, 68, 1.0], [300, 72, 0.8], [410, 60, 1.0],
  [548, 74, 0.7], [24, 108, 0.9], [560, 104, 1.0], [604, 96, 0.7],
]);
const SERRALADES = Object.freeze([
  'M 20 300 L 62 236 L 88 266 L 118 208 L 152 268 L 186 226 L 222 292 '
    + 'L 262 240 L 302 296 L 344 250 L 386 302 L 430 258 L 474 316 Z',
  'M 100 320 L 138 272 L 168 306 L 208 262 L 246 320 L 286 280 L 326 326 Z',
]);
const CAMINS = Object.freeze([
  'M 102 72 C 160 60 196 88 232 96 S 282 130 300 130',
  'M 301 47 C 318 70 328 96 352 130',
  'M 352 130 C 338 150 300 162 218 187',
]);

/* ─────────────────────────── el mòdul ─────────────────────────── */

const SVG_NS = 'http://www.w3.org/2000/svg';

const modul = {
  id: 'ui.mapa_terreta',
  contracte: CONTRACTE_ESPERAT,

  init(ctx, opcions = {}) {
    this.ctx = ctx ?? null;
    this.doc = ctx?.doc ?? (typeof document !== 'undefined' ? document : null);
    this.servei = ctx?.serveis?.obtenir?.('ui') ?? null;
    this.t = (clau, params) => textDe(ctx?.t, clau, params);
    this.opcions = { enTriar: null, tancarEnTriar: true, ...opcions };
    this._triat = null;
    this._nodes = [];
    this._muntat = false;
    this._visible = false;
    this._el = null;
    this.arrel = this.doc?.getElementById?.('fets-pantalla') ?? null;
    if (!this.arrel || !this.doc?.createElement) return this;
    const registrar = this.servei?.registrarPantalla;
    if (typeof registrar === 'function') {
      registrar('mapa', (dades) => this.pintar(dades));
    }
    return this;
  },

  /** Les dades de la campanya: `dades.campanya`, `dades.pobles` o la llista provisional. */
  _campanya(dades) {
    const c = dades ?? this.ctx?.dades?.campanya ?? null;
    if (c && Array.isArray(c.pobles) && c.pobles.length) return c.pobles;
    if (c && Array.isArray(c.nivells) && c.nivells.length) return c.nivells;
    if (Array.isArray(dades?.pobles) && dades.pobles.length) return dades.pobles;
    return POBLES;
  },

  /** L'avanç: el que ens passen, o el servei de B10, o els flags de l'estat. */
  _progres(dades) {
    if (dades?.progres) return dades.progres;
    const campanya = this.ctx?.serveis?.obtenir?.('joc.campanya');
    if (campanya && typeof campanya.progres === 'function') {
      try { return campanya.progres(); } catch { /* seguim avall */ }
    }
    const flags = this.ctx?.estat?.flags ?? {};
    return flags['campanya.progres'] ?? flags['campanya.guanyats'] ?? null;
  },

  /** Els nodes calculats amb les dades vives (sense pintar res). */
  nodes(dades) {
    if (dades) return nodesMapa({ pobles: this._campanya(dades), progres: this._progres(dades) });
    return this._nodes;
  },

  _svg(tag, attrs = {}, fills = []) {
    const el = this.doc.createElementNS ? this.doc.createElementNS(SVG_NS, tag) : this.doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    for (const f of fills) el.appendChild(f);
    return el;
  },

  /** El dibuix del poble: punt obert, segell de rajola o cadenat. */
  _marcDibuix(node) {
    const { estat } = node;
    if (estat === ESTAT_POBLE.GUANYAT) {
      return this._svg('svg', { class: 'fets-mapa-marc', viewBox: '0 0 32 32', 'aria-hidden': 'true' }, [
        this._svg('rect', { x: 5, y: 5, width: 22, height: 22, rx: 2, fill: 'currentColor', opacity: '0.18' }),
        this._svg('path', { d: 'M9 9h14v14H9z', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6' }),
        this._svg('path', { d: 'M12 16.5l3 3 5.5-6.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.4', 'stroke-linecap': 'round' }),
      ]);
    }
    if (estat === ESTAT_POBLE.BLOQUEJAT || estat === ESTAT_POBLE.OCULT) {
      return this._svg('svg', { class: 'fets-mapa-marc', viewBox: '0 0 32 32', 'aria-hidden': 'true' }, [
        this._svg('rect', { x: 9, y: 14, width: 14, height: 11, rx: 2, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8' }),
        this._svg('path', { d: 'M12 14v-3a4 4 0 0 1 8 0v3', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8' }),
        this._svg('circle', { cx: 16, cy: 19.5, r: 1.6, fill: 'currentColor' }),
      ]);
    }
    return this._svg('svg', { class: 'fets-mapa-marc', viewBox: '0 0 32 32', 'aria-hidden': 'true' }, [
      this._svg('circle', { cx: 16, cy: 16, r: 7.5, fill: 'none', stroke: 'currentColor', 'stroke-width': '2' }),
      this._svg('circle', { cx: 16, cy: 16, r: 3, fill: 'currentColor' }),
    ]);
  },

  /** Pinta la pantalla dins de `#fets-pantalla` (o dins del contenidor que ens donen). */
  pintar(dades) {
    const { doc } = this;
    if (!doc?.createElement || !this.arrel) { this._muntat = false; return this; }
    this._nodes = nodesMapa({ pobles: this._campanya(dades), progres: this._progres(dades) });

    for (const vell of [...(this.arrel.children ?? [])]) {
      if (vell?.className === 'fets-mapa fets-marc') this.arrel.removeChild(vell);
    }
    this._tancarGermans();
    const marc = doc.createElement('section');
    marc.className = 'fets-mapa fets-marc';
    marc.setAttribute('role', 'dialog');
    marc.setAttribute('aria-label', this.t('mapa.titol'));

    const cap = doc.createElement('header');
    cap.className = 'fets-mapa-cap';
    const titol = doc.createElement('h2');
    titol.textContent = this.t('mapa.titol');
    const sub = doc.createElement('p');
    sub.className = 'fets-mapa-sub';
    sub.textContent = this.t('mapa.subtitol');
    cap.appendChild(titol);
    cap.appendChild(sub);
    const tornar = doc.createElement('button');
    tornar.className = 'fets-mapa-tornar';
    tornar.setAttribute('type', 'button');
    tornar.textContent = this.t('mapa.tornar');
    tornar.addEventListener('click', () => this.tancar());
    cap.appendChild(tornar);
    marc.appendChild(cap);

    const planol = doc.createElement('div');
    planol.className = 'fets-mapa-planol';

    /* OC-07 · mapa nocturn: cel estrellat, cales, relleu i camins puntejats
       entre Morella → Peníscola → Castelló → Vila-real. El primer `path`
       continua sent `COSTA.mar` i el segon `COSTA.cami`, per a les proves B11. */
    const celestial = CEL.map(([cx, cy, r]) => this._svg('circle', {
      cx, cy, r, fill: '#ffedc6', opacity: r > 1 ? '0.78' : '0.45',
    }));
    const serralades = SERRALADES.map((d, i) => this._svg('path', {
      d, fill: i === 0 ? '#3a3026' : '#4a3a2c', opacity: i === 0 ? '0.72' : '0.5',
    }));
    const camins = CAMINS.map((d) => this._svg('path', {
      d, fill: 'none', stroke: '#e9c26a', 'stroke-width': '2.2',
      'stroke-linecap': 'round', 'stroke-dasharray': '2 8', opacity: '0.8',
    }));
    const costa = this._svg('svg', {
      class: 'fets-mapa-costa',
      viewBox: `0 0 ${COSTA.amplada} ${COSTA.altura}`,
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
    }, [
      this._svg('path', { d: COSTA.mar, fill: '#173a4a', opacity: '0.55' }),
      this._svg('path', { d: COSTA.cami, fill: '#2f2a1e' }),
      ...celestial,
      this._svg('path', {
        d: 'M 40 84 C 84 68 140 92 188 78 C 242 64 300 88 352 72 '
          + 'C 418 56 470 82 526 60 C 568 44 606 62 636 52',
        fill: 'none', stroke: '#7fb7c9', 'stroke-width': '1.4', opacity: '0.35',
      }),
      ...serralades,
      ...camins,
      this._svg('path', {
        d: 'M 96 128 q 8 -10 16 0 q -8 6 -16 0 M 252 216 q 10 -12 20 0 q -10 8 -20 0 '
          + 'M 432 118 q 8 -10 16 0 q -8 6 -16 0',
        fill: 'none', stroke: '#9fd0d8', 'stroke-width': '1.2', opacity: '0.5',
      }),
    ]);
    planol.appendChild(costa);

    const actual = pobleActual(this._nodes);
    for (const node of this._nodes) {
      const boto = doc.createElement('button');
      boto.setAttribute('type', 'button');
      boto.className = `fets-mapa-poble fets-mapa-poble--${node.estat}${actual && actual.id === node.id ? ' ara' : ''}`;
      // `dataset` és de només lectura: assignar-li eixe objecte llança TypeError en
      // mode estricte (els mòduls ho són) i la pantalla del mapa no es pinta MAI.
      // El va caçar el porter amb navegador (h6m); les 20 proves de Node no hi arribe
      // perquè en Node no hi ha DOM. PROFESSOR, 30/10 14:52.
      boto.dataset.nivell = node.id;
      boto.style.left = `${node.x}%`;
      boto.style.top = `${node.y}%`;
      boto.setAttribute('aria-label', this._etiqueta(node));
      if (!node.obert) {
        boto.setAttribute('aria-disabled', 'true');
        boto.disabled = true;
      }
      boto.appendChild(this._marcDibuix(node));
      const nom = doc.createElement('span');
      nom.className = 'fets-mapa-poble__nom';
      nom.textContent = node.nom;
      if (node.estrelles > 0) {
        const segell = doc.createElement('span');
        segell.className = 'fets-mapa-estrelles';
        segell.setAttribute('aria-hidden', 'true');
        segell.textContent = `${'★'.repeat(node.estrelles)}${'☆'.repeat(3 - node.estrelles)}`;
        boto.appendChild(segell);
      }
      const su = doc.createElement('span');
      su.className = 'fets-mapa-poble__sub';
      su.textContent = node.subtitol
        || (node.estat === ESTAT_POBLE.GUANYAT ? this.t('mapa.guanyat') : '')
        || (node.ocult && node.obert ? this.t('mapa.ocult') : '');
      boto.appendChild(nom);
      boto.appendChild(su);
      boto.addEventListener('click', () => this.triar(node.id));
      planol.appendChild(boto);
    }
    marc.appendChild(planol);

    const peu = doc.createElement('p');
    peu.className = 'fets-mapa-peu';
    peu.textContent = this.t('mapa.pista');
    marc.appendChild(peu);

    marc.setAttribute('tabindex', '-1');
    this.arrel.appendChild(marc);
    this._el = marc;
    this._muntat = true;
    this._visible = true;
    // Tornar al mapa després d'un final arranca la pista curta «entre nivells».
    const fase = this.ctx?.estat?.nivell?.fase;
    if (fase === FASE.VICTORIA || fase === FASE.DERROTA) {
      this.ctx?.bus?.emit?.(EV.MUSICA, { pista: 'mapa' });
    }
    if (typeof marc.focus === 'function') {
      try { marc.focus({ preventScroll: true }); } catch { try { marc.focus(); } catch { /* DOM de joguet */ } }
    }
    return this;
  },

  /** L'etiqueta que llig el lector de pantalla: nom, què hi ha i si es pot entrar. */
  _etiqueta(node) {
    const parts = [node.nom];
    if (node.subtitol) parts.push(node.subtitol);
    if (node.estat === ESTAT_POBLE.GUANYAT) parts.push(this.t('mapa.guanyat'));
    else if (!node.obert) parts.push(this.t('mapa.bloquejat'));
    if (node.estrelles > 0) parts.push(this.t('mapa.estrelles', { n: node.estrelles }));
    return parts.filter(Boolean).join(' · ');
  },

  /** Entrar en un poble. Si no està obert, no passa res (ni un avís, ni un soroll). */
  triar(id) {
    const node = (this._nodes ?? []).find((n) => n.id === id);
    if (!node || !potEntrar(node)) return { ok: false, motiu: node ? node.estat : 'desconegut', id };
    this._triat = id;
    if (this.ctx?.estat?.flags) this.ctx.estat.flags['campanya.triada'] = id;
    let enTriar = this.opcions?.enTriar;
    if (typeof enTriar === 'function') {
      try { enTriar(id, node); } catch { /* que no trenque la pantalla */ }
    } else {
      const servei = this.ctx?.serveis?.obtenir?.('joc.campanya');
      if (servei && typeof servei.triar === 'function') {
        try { servei.triar(id); } catch { /* seguim */ }
      }
    }
    if (this.opcions?.tancarEnTriar !== false) this.amagar();
    return { ok: true, id, node };
  },

  amagar() {
    this._visible = false;
    if (this._el && this.arrel?.removeChild) {
      try { this.arrel.removeChild(this._el); } catch { /* ja no hi és */ }
    }
    this._el = null;
    this._obrirGermans();
    const previ = this._focusPrevi;
    this._focusPrevi = null;
    if (previ && typeof previ.focus === 'function') {
      try { previ.focus({ preventScroll: true }); } catch { try { previ.focus(); } catch { /* res */ } }
    }
    return this;
  },

  /** Tanca les altres pantalles del contenidor sense esborrar-les (B10-02). */
  _tancarGermans() {
    const arrel = this.arrel;
    if (!arrel || !arrel.children) return;
    if (!this._germans) {
      const doc = this.doc;
      const actiu = doc?.activeElement ?? null;
      this._focusPrevi = actiu && actiu !== arrel && !this._dins(actiu, arrel) ? actiu : null;
      this._germans = [...arrel.children].filter((e) => e && e.className !== 'fets-mapa fets-marc');
    }
    for (const g of this._germans) {
      if (!g) continue;
      // `hidden` no basta: els fulls del joc fixen `display:flex` al menú i eixa
      // regla guanya l'atribut. Per això es guarda el `display` en línia i es
      // posa `none`, que sí que guanya; en `_obrirGermans()` es restaura.
      if (!g.dataset || g.dataset.b1002 === undefined) {
        if (g.dataset) g.dataset.b1002 = g.style?.display ?? '';
      }
      if (g.style) g.style.display = 'none';
      g.hidden = true;
      if (typeof g.setAttribute === 'function') g.setAttribute('aria-hidden', 'true');
    }
  },

  /** Torna a obrir les pantalles que hi havia davall (B10-02). */
  _obrirGermans() {
    const germans = this._germans;
    this._germans = null;
    if (!germans) return;
    for (const g of germans) {
      if (!g) continue;
      g.hidden = false;
      if (g.style) g.style.display = g.dataset?.b1002 ?? '';
      if (g.dataset) delete g.dataset.b1002;
      if (typeof g.setAttribute === 'function') g.removeAttribute?.('aria-hidden');
    }
  },

  /** És `el` dins de `arrel`? (per a no guardar un focus que desapareixerà) */
  _dins(el, arrel) {
    let n = el;
    while (n) { if (n === arrel) return true; n = n.parentNode ?? null; }
    return false;
  },

  tancar() {
    this.amagar();
    const servei = this.servei;
    if (servei && typeof servei.tancar === 'function' && servei._pantalla === 'mapa') servei.tancar();
    return this;
  },

  estat() {
    return {
      muntat: !!this._muntat,
      visible: !!this._visible,
      triat: this._triat,
      nodes: (this._nodes ?? []).map((n) => ({ id: n.id, nom: n.nom, estat: n.estat, obert: n.obert })),
    };
  },

  destruir() {
    this.amagar();
    this._nodes = [];
    this._triat = null;
    this._muntat = false;
    return this;
  },

  dispose() { return this.destruir(); },
};

export default modul;
export { nodesMapa as calculaNodes, potEntrar as potEntrarAlPoble };
