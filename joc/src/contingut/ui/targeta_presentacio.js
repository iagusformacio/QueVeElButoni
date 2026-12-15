/**
 * R22.1 · LA TARGETA DE PRESENTACIÓ (disseny de CAIXA · textos de FETS)
 * -------------------------------------------------------------------------
 * La primera vegada que arriba un monstre (o un xiquet) pel Pou, el joc es
 * para suaument i la Iaia el presenta:
 *
 *   · a l'esquerra la Iaia, amb la cara que toca (explicant, sorpresa, preocupada)
 *   · a la dreta el retrat, que entra lliscant
 *   · el nom gran i tres línies: qui és, què fa al cau i què necessita
 *   · i per als xiquets, de què tenen por (si FETS ja ho ha escrit) i per on entren
 *
 * Botó «Entesos!» i casella «No tornes a mostrar-ho». Després, al Bestiari (B).
 *
 * Els retrats pintats WebP són l'art principal; l'SVG en línia només queda com a
 * reserva si falla la càrrega d'un recurs. La targeta carrega el retrat pintat
 * del monstre i `iaia/iaia_explicant.webp` per a la Iaia.
 *
 * Servei: `ui.targeta_presentacio`.
 *   mostrar(entrada) · tancar() · vist(tipus) · oblidar(tipus) · estat()
 *
 * Propietari: CAIXA. Contracte 1.1.0. No toca `nucli/` ni `contracte.js`.
 */
import { VERSIO_CONTRACTE } from '../../nucli/contracte.js';

/* ─────────────── reserves SVG (32 × 32) i metadades dels tipus ───────────── */

/** Recanvis SVG per als monstres i els xiquets, amb el color del model 3D. */
export const RETRATS = Object.freeze({
 "bruixa": {
  "classe": "monstre",
  "color": "#6e2ca8",
  "dibuix": "<path d=\"M16 3l8.4 12H7.6z\" fill=\"#6e2ca8\"/><rect x=\"6.6\" y=\"14\" width=\"18.8\" height=\"3.2\" rx=\"1.6\" fill=\"#e6b455\"/><circle cx=\"16\" cy=\"23\" r=\"6.6\" fill=\"#e8be9e\"/><path d=\"M9.6 23c0-4 2.8-6.6 6.4-6.6S22.4 19 22.4 23z\" fill=\"#2f2130\" opacity=\".25\"/><circle cx=\"13.6\" cy=\"22\" r=\"1.2\" fill=\"#1b1622\"/><circle cx=\"18.4\" cy=\"22\" r=\"1.2\" fill=\"#1b1622\"/>"
 },
 "quarantamaula": {
  "classe": "monstre",
  "color": "#a9682f",
  "dibuix": "<circle cx=\"16\" cy=\"16.5\" r=\"10.4\" fill=\"#dba86a\"/><path d=\"M9.6 8.4q1.6-3.4 3.4 0 1.6-3.4 3-0.4 1.6-3 3 0.4\" fill=\"#c0392b\"/><circle cx=\"11.4\" cy=\"8.6\" r=\"2.5\" fill=\"#c0392b\"/><circle cx=\"16\" cy=\"7.4\" r=\"2.7\" fill=\"#c0392b\"/><circle cx=\"20.6\" cy=\"8.6\" r=\"2.5\" fill=\"#c0392b\"/><path d=\"M12.6 16.4h6.8l-3.4 4.4z\" fill=\"#e08a2e\"/><circle cx=\"12.4\" cy=\"13.6\" r=\"1.7\" fill=\"#1b1622\"/><circle cx=\"19.6\" cy=\"13.6\" r=\"1.7\" fill=\"#1b1622\"/><circle cx=\"16\" cy=\"22.6\" r=\"2.1\" fill=\"#c0392b\"/><path d=\"M5.6 21.4q2.6 2.6 5 1.2M26.4 21.4q-2.6 2.6-5 1.2\" stroke=\"#b5854a\" stroke-width=\"1.2\" fill=\"none\"/>"
 },
 "dimoni_xicotet": {
  "classe": "monstre",
  "color": "#c0392b",
  "dibuix": "<path d=\"M8 10l2-5 3.4 4.2M24 10l-2-5-3.4 4.2\" stroke=\"#7a1f16\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\"/><circle cx=\"16\" cy=\"18\" r=\"8.6\" fill=\"#c0392b\"/><circle cx=\"13\" cy=\"17\" r=\"1.7\" fill=\"#ffe066\"/><circle cx=\"19\" cy=\"17\" r=\"1.7\" fill=\"#ffe066\"/><path d=\"M12.6 22q3.4 2.6 6.8 0\" stroke=\"#3a0f0a\" stroke-width=\"1.6\" fill=\"none\" stroke-linecap=\"round\"/>"
 },
 "home_del_sac": {
  "classe": "monstre",
  "color": "#7a6a52",
  "dibuix": "<path d=\"M16 3c6 0 9 4 9 9 0 4-2 7-4 10-1 2-3 5-5 5s-4-3-5-5c-2-3-4-6-4-10 0-5 3-9 9-9z\" fill=\"#c9b390\"/><path d=\"M9 9c2 2 12 2 14 0\" stroke=\"#8a7452\" stroke-width=\"2\" fill=\"none\"/><circle cx=\"13\" cy=\"16\" r=\"1.5\" fill=\"#241d17\"/><circle cx=\"19\" cy=\"16\" r=\"1.5\" fill=\"#241d17\"/><path d=\"M13 21q3 2 6 0\" stroke=\"#8a7452\" stroke-width=\"1.5\" fill=\"none\" stroke-linecap=\"round\"/>"
 },
 "moro_mussa": {
  "classe": "monstre",
  "color": "#3d6b8a",
  "dibuix": "<circle cx=\"16\" cy=\"17\" r=\"9.6\" fill=\"#a5714a\"/><path d=\"M6.4 13.6q0-6.6 9.6-6.6t9.6 6.6q-4.6-2.6-9.6-2.6t-9.6 2.6z\" fill=\"#eae4d6\"/><path d=\"M6.4 13.6q4.6-2.6 9.6-2.6t9.6 2.6\" stroke=\"#c9c2b2\" stroke-width=\"1.2\" fill=\"none\"/><rect x=\"12.4\" y=\"11.2\" width=\"7.2\" height=\"2.6\" rx=\"1.3\" fill=\"#2f8f6b\"/><circle cx=\"12.6\" cy=\"17\" r=\"1.5\" fill=\"#1b1622\"/><circle cx=\"19.4\" cy=\"17\" r=\"1.5\" fill=\"#1b1622\"/><path d=\"M11.6 21.2q4.4 2.2 8.8 0\" stroke=\"#2b1a14\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M15 21.4h2\" stroke=\"#e8d8c8\" stroke-width=\"1\"/>"
 },
 "bubota": {
  "classe": "monstre",
  "color": "#8f9bb3",
  "dibuix": "<path d=\"M16 4c6.4 0 10 4.6 10 10v12c0 2-2 3-3.2 1l-2-2.4-2.2 3.2-2.6-3.2-2.6 3.2-2.2-3.2-2 2.4C7 30 5 29 5 27V14C5 8.6 9.6 4 16 4z\" fill=\"#c9d2e0\" opacity=\".92\"/><circle cx=\"12.4\" cy=\"15\" r=\"2.6\" fill=\"#e8344a\"/><circle cx=\"19.6\" cy=\"15\" r=\"2.6\" fill=\"#e8344a\"/><ellipse cx=\"16\" cy=\"23\" rx=\"3\" ry=\"4\" fill=\"#3a2b46\" opacity=\".55\"/>"
 },
 "xiquet_fantasma": {
  "classe": "xiquet",
  "color": "#f7f8fc",
  "dibuix": "<path d=\"M16 4c6 0 9 4 9 9v11c0 2-2 3-3 1l-2-2-2 3-2-3-2 3-2-3-2 2c-1 2-3 1-3-1V13c0-5 3-9 9-9z\" fill=\"#f7f8fc\" stroke=\"#a8b2c8\" stroke-width=\"0.9\"/><ellipse cx=\"12.5\" cy=\"14\" rx=\"2.4\" ry=\"3\" fill=\"#1b1622\"/><ellipse cx=\"19.5\" cy=\"14\" rx=\"2.4\" ry=\"3\" fill=\"#1b1622\"/><path d=\"M13 21q3 2 6 0\" stroke=\"#1b1622\" stroke-width=\"1.4\" fill=\"none\" stroke-linecap=\"round\"/>"
 },
 "xiquet_carabassa": {
  "classe": "xiquet",
  "color": "#ff7a12",
  "dibuix": "<ellipse cx=\"16\" cy=\"17\" rx=\"11\" ry=\"10\" fill=\"#ff7a12\"/><path d=\"M16 7c0-2 1-4 3-4\" stroke=\"#2d8a34\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M9 14l4 3M23 14l-4 3\" stroke=\"#241d2e\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M10 23q6 3 12 0\" stroke=\"#241d2e\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\"/>"
 },
 "xiqueta_bruixeta": {
  "classe": "xiquet",
  "color": "#6e2ca8",
  "dibuix": "<path d=\"M16 2l8 12h-16z\" fill=\"#6e2ca8\"/><rect x=\"7\" y=\"13\" width=\"18\" height=\"3.4\" rx=\"1.7\" fill=\"#ff8a1f\"/><circle cx=\"16\" cy=\"23\" r=\"7\" fill=\"#e8be9e\"/><circle cx=\"13.4\" cy=\"22\" r=\"1.3\" fill=\"#1b1622\"/><circle cx=\"18.6\" cy=\"22\" r=\"1.3\" fill=\"#1b1622\"/><path d=\"M14 26q2 1.6 4 0\" stroke=\"#9c5f4f\" stroke-width=\"1.3\" fill=\"none\" stroke-linecap=\"round\"/>"
 },
 "monitora_esplai": {
  "classe": "xiquet",
  "color": "#28b868",
  "dibuix": "<path d=\"M6 30c0-6 4-9 10-9s10 3 10 9z\" fill=\"#28b868\"/><path d=\"M12 21l4 4 4-4\" stroke=\"#ffd629\" stroke-width=\"3\" fill=\"none\" stroke-linejoin=\"round\"/><circle cx=\"16\" cy=\"13\" r=\"7.4\" fill=\"#e8be9e\"/><path d=\"M8.8 11c1-5 4-7 7.2-7s6.2 2 7.2 7z\" fill=\"#5c341d\"/><circle cx=\"13.4\" cy=\"13.6\" r=\"1.2\" fill=\"#1b1622\"/><circle cx=\"18.6\" cy=\"13.6\" r=\"1.2\" fill=\"#1b1622\"/><path d=\"M14 17q2 1.6 4 0\" stroke=\"#9c5f4f\" stroke-width=\"1.3\" fill=\"none\" stroke-linecap=\"round\"/>"
 },
 "guiri_paella": {
  "classe": "xiquet",
  "color": "#f26468",
  "dibuix": "<path d=\"M5 30c1-5 5-7 11-7s10 2 11 7z\" fill=\"#f5f5fa\"/><path d=\"M12 24v6M20 24v6\" stroke=\"#269ed9\" stroke-width=\"2.2\"/><circle cx=\"16\" cy=\"12\" r=\"7.6\" fill=\"#f26468\"/><path d=\"M9 10h14l-1.6 4H10.6z\" fill=\"#181622\" opacity=\".8\"/><path d=\"M13 19q3 2 6 0\" stroke=\"#8c2f33\" stroke-width=\"1.4\" fill=\"none\" stroke-linecap=\"round\"/>"
 },
 "president_falla": {
  "classe": "xiquet",
  "color": "#283d66",
  "dibuix": "<path d=\"M4 30c1-5 6-7 12-7s11 2 12 7z\" fill=\"#283d66\"/><path d=\"M9 24l7 5 7-5\" stroke=\"#f7ce3e\" stroke-width=\"2.6\" fill=\"none\"/><path d=\"M15 22h2l1 6-2 2-2-2z\" fill=\"#b82234\"/><circle cx=\"16\" cy=\"11.5\" r=\"6.8\" fill=\"#e8be9e\"/><path d=\"M9.4 10c.8-4 3.6-6 6.6-6s5.8 2 6.6 6z\" fill=\"#241f26\"/><circle cx=\"13.6\" cy=\"12\" r=\"1.1\" fill=\"#1b1622\"/><circle cx=\"18.4\" cy=\"12\" r=\"1.1\" fill=\"#1b1622\"/>"
 },
 "fallera_embutida": {
  "classe": "xiquet",
  "color": "#ffd23f",
  "dibuix": "<path d=\"M4 30c1-5 6-7 12-7s11 2 12 7z\" fill=\"#3b1f55\"/><path d=\"M8 26l8 4 8-4\" stroke=\"#ffd23f\" stroke-width=\"2.2\" fill=\"none\"/><circle cx=\"16\" cy=\"12\" r=\"7.2\" fill=\"#e8be9e\"/><path d=\"M8.8 10c1-4.6 3.8-6.8 7.2-6.8S22.2 5.4 23.2 10z\" fill=\"#2a1a12\"/><circle cx=\"16\" cy=\"5.6\" r=\"2.6\" fill=\"#ffd23f\"/><circle cx=\"13.4\" cy=\"12.4\" r=\"1.2\" fill=\"#1b1622\"/><circle cx=\"18.6\" cy=\"12.4\" r=\"1.2\" fill=\"#1b1622\"/><path d=\"M13.6 16.4q2.4 2 4.8 0\" stroke=\"#a8402f\" stroke-width=\"1.4\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M24 20c3 1 4 5 2 8-2-3-4-4-4-8z\" fill=\"#e8344a\"/>"
 },
 "home_dels_nassos": {
  "classe": "monstre",
  "color": "#8a6a3a",
  "dibuix": "<circle cx=\"16\" cy=\"17\" r=\"10.2\" fill=\"#e8c9a0\"/><path d=\"M5.8 10.6q10.2-6.4 20.4 0-1.6 2.6-10.2 2.6T5.8 10.6z\" fill=\"#7a4b2a\"/><circle cx=\"16\" cy=\"17\" r=\"2.6\" fill=\"#c9885a\"/><circle cx=\"11.2\" cy=\"14.4\" r=\"1.7\" fill=\"#c9885a\"/><circle cx=\"20.8\" cy=\"14.4\" r=\"1.7\" fill=\"#c9885a\"/><circle cx=\"11.4\" cy=\"19.6\" r=\"1.7\" fill=\"#c9885a\"/><circle cx=\"20.6\" cy=\"19.6\" r=\"1.7\" fill=\"#c9885a\"/><circle cx=\"16\" cy=\"13.4\" r=\"1.5\" fill=\"#c9885a\"/><circle cx=\"16\" cy=\"20.8\" r=\"1.5\" fill=\"#c9885a\"/><circle cx=\"12.2\" cy=\"11.6\" r=\"1.3\" fill=\"#1b1622\"/><circle cx=\"19.8\" cy=\"11.6\" r=\"1.3\" fill=\"#1b1622\"/><path d=\"M12.8 23.2q3.2 2 6.4 0\" stroke=\"#8a4a30\" stroke-width=\"1.4\" fill=\"none\" stroke-linecap=\"round\"/>"
 },
 "drac_patriarca": {
  "classe": "monstre",
  "color": "#4c7a46",
  "dibuix": "<path d=\"M8.6 7.2l2.6 4.2-4.6-.6zM23.4 7.2l-2.6 4.2 4.6-.6z\" fill=\"#c9b071\"/><path d=\"M5.4 18.4q0-7.6 10.6-7.6t10.6 7.6q0 6-10.6 6t-10.6-6z\" fill=\"#4c7a46\"/><path d=\"M9.4 18.6q6.6-2.6 13.2 0\" stroke=\"#2f5230\" stroke-width=\"1.4\" fill=\"none\"/><circle cx=\"12\" cy=\"13.4\" r=\"1.8\" fill=\"#f0d68a\"/><circle cx=\"20\" cy=\"13.4\" r=\"1.8\" fill=\"#f0d68a\"/><circle cx=\"12\" cy=\"13.4\" r=\".7\" fill=\"#1b1622\"/><circle cx=\"20\" cy=\"13.4\" r=\".7\" fill=\"#1b1622\"/><path d=\"M10.6 21.4l2 2 1.8-2 1.8 2 1.8-2 2 2\" stroke=\"#f0ece0\" stroke-width=\"1.3\" fill=\"none\"/><path d=\"M16 10.6V6.4\" stroke=\"#2f5230\" stroke-width=\"1.6\" stroke-linecap=\"round\"/>"
 },
 "papa_luna": {
  "classe": "xiquet",
  "color": "#c9a24a",
  "dibuix": "<path d=\"M10 14l2-9h8l2 9z\" fill=\"#d9a441\"/><circle cx=\"16\" cy=\"20\" r=\"7\" fill=\"#b9ad98\"/><path d=\"M7 29c1-5 5-7 9-7s8 2 9 7z\" fill=\"#8a2b2b\"/>"
 },
 "tombatossals": {
  "classe": "xiquet",
  "color": "#b85a3a",
  "dibuix": "<circle cx=\"16\" cy=\"16\" r=\"8\" fill=\"#d8a47f\"/><path d=\"M8 13q8-5 16 0l-2 3H10z\" fill=\"#b83a2a\"/><path d=\"M9 19q7 7 14 0v5q-7 5-14 0z\" fill=\"#4a3222\"/>"
 },
 "pasqualet": {
  "classe": "xiquet",
  "color": "#e08a2e",
  "dibuix": "<circle cx=\"16\" cy=\"16\" r=\"7.5\" fill=\"#d8a47f\"/><path d=\"M9 12q7-5 14 0H9z\" fill=\"#8a3a5a\"/><path d=\"M7 29c1-5 4-7 9-7s8 2 9 7z\" fill=\"#2a1f36\"/><path d=\"M11 23l5 4 5-4\" stroke=\"#ffd23f\" stroke-width=\"2\" fill=\"none\"/>"
 }
});

const RETRATS_V1 = new Set(['papa_luna', 'tombatossals', 'pasqualet']);

/** Recursos pintats que s'ensenyen en la targeta d'arribada. */
export const urlRetratPintat = (tipus, base = 'recursos/') => {
  if (RETRATS_V1.has(tipus)) {
    const baseV1 = base ? String(base).replace(/recursos\/?$/, 'recursos_v1/') : 'recursos_v1/';
    return `${baseV1}retrats/retrat_${tipus}.webp`;
  }
  return `${base}retrats/retrat_${tipus}.webp`;
};
export const urlIaiaExplicant = (base = 'recursos/') => `${base}iaia/iaia_explicant.webp`;

/** Cara de recanvi per a un tipus que no coneguem. */
export const RETRAT_GENERIC = Object.freeze({
  classe: 'desconegut',
  color: '#6b5a86',
  dibuix: '<circle cx="16" cy="16" r="11" fill="#6b5a86"/>'
    + '<circle cx="12.4" cy="14.6" r="1.6" fill="#e8e2f2"/><circle cx="19.6" cy="14.6" r="1.6" fill="#e8e2f2"/>'
    + '<path d="M12 21q4 2 8 0" stroke="#e8e2f2" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
});

/** La Iaia, en tres cares. El cos és el mateix; canvien celles, ulls i boca. */
export const IAIA = Object.freeze({
  explicant: {
    celles: '<path d="M60 80q8-4 15-1"/><path d="M87 79q7-3 15 1"/>',
    ulls: '<g fill="#2a2130"><circle cx="67" cy="93" r="2.8"/><circle cx="93" cy="93" r="2.8"/></g>',
    boca: '<path d="M70 116q10 8 20 0" fill="#7c3a34" stroke="#9c5f4f" stroke-width="2.2"/>',
  },
  sorpresa: {
    celles: '<path d="M59 72q9-6 16-2"/><path d="M86 70q8-4 16 2"/>',
    ulls: '<g fill="#2a2130"><circle cx="67" cy="92" r="3.6"/><circle cx="93" cy="92" r="3.6"/></g>'
      + '<g fill="none" stroke="#e6b455" stroke-width="1.4" opacity=".55"><circle cx="67" cy="92" r="7"/><circle cx="93" cy="92" r="7"/></g>',
    boca: '<ellipse cx="80" cy="117" rx="7" ry="8" fill="#7c3a34" stroke="#9c5f4f" stroke-width="2"/>',
  },
  preocupada: {
    celles: '<path d="M59 86q9 3 16 6"/><path d="M86 92q8-3 16-6"/>',
    ulls: '<g fill="#2a2130"><ellipse cx="67" cy="94" rx="2.6" ry="2.2"/><ellipse cx="93" cy="94" rx="2.6" ry="2.2"/></g>'
      + '<path d="M62 99q5 3 10 0M88 99q5 3 10 0" stroke="#b98f74" stroke-width="1.4" fill="none"/>',
    boca: '<path d="M70 118q5-4 10 0t10 0" fill="none" stroke="#9c5f4f" stroke-width="2.4" stroke-linecap="round"/>',
  },
});

/** Quin gest fa la Iaia amb cada tipus (es pot forçar des de l'entrada). */
export const EXPRESSIO = Object.freeze({
  quarantamaula: 'preocupada',
  home_del_sac: 'preocupada',
  drac_patriarca: 'preocupada',
  moro_mussa: 'sorpresa',
  bubota: 'sorpresa',
  home_dels_nassos: 'sorpresa',
  xiquet_fantasma: 'sorpresa',
  xiquet_carabassa: 'preocupada',
});

/** Textos. FETS els pot canviar des de `textos_va.json` (`ui.targeta.*`). */
export const TEXT = Object.freeze({
  etiquetaMonstre: 'Ha arribat pel Pou',
  etiquetaXiquet: 'T’ha vingut a vore',
  qui: 'Qui és',
  fa: 'Què fa al cau',
  necessita: 'Què necessita',
  por: 'De què té por',
  entra: 'Per on entra',
  senseSala: 'Encara no té sala: només vol fer por.',
  boto: 'Entesos!',
  oblida: 'No tornes a mostrar-ho',
  tancar: 'Tancar (Esc)',
  entraPortal: 'Entra per la porta del carrer, amb els seus pares al darrere.',
  /** Si FETS no ha escrit la por del xiquet, la línia no ix. */
  porBuit: '',
});

/* ─────────────────────────── utilitats ─────────────────────────── */

function esc(t) {
  return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** Emplena una plantilla canviant **totes** les ocurrències de cada clau. */
function emplena(plantilla, dades) {
  let out = String(plantilla);
  for (const [k, v] of Object.entries(dades)) out = out.split('{' + k + '}').join(String(v));
  return out;
}

/** SVG del retrat d'un tipus, a la mida que siga. */
export function svgRetrat(tipus, mida = 132) {
  const r = RETRATS[tipus] ?? RETRAT_GENERIC;
  return '<svg class="fets-targeta__dibuix" viewBox="0 0 32 32" width="' + mida + '" height="' + mida
    + '" aria-hidden="true" focusable="false">'
    + '<circle cx="16" cy="16" r="15.4" fill="' + r.color + '" opacity=".22"/>'
    + '<circle cx="16" cy="16" r="15.4" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="1.1"/>'
    + r.dibuix + '</svg>';
}

/** SVG de la Iaia amb la cara que toque. */
export function svgIaia(expressio = 'explicant', mida = 132) {
  const e = IAIA[expressio] ?? IAIA.explicant;
  return '<svg class="fets-targeta__iaia-svg" viewBox="0 0 160 170" width="' + mida + '" height="' + Math.round(mida * 170 / 160)
    + '" aria-hidden="true" focusable="false">'
    + '<rect width="160" height="170" fill="#2b2036"/>'
    + '<path d="M32 80q0-48 48-48t48 48q0 11-5 17l-11-7q-14 8-32 8t-32-8l-11 7q-5-6-5-17z" fill="#5c2f6e"/>'
    + '<g fill="#c9a3e0" opacity=".5"><circle cx="58" cy="52" r="2"/><circle cx="76" cy="44" r="2"/>'
    + '<circle cx="96" cy="50" r="2"/><circle cx="110" cy="62" r="2"/><circle cx="48" cy="66" r="2"/>'
    + '<circle cx="120" cy="74" r="1.8"/><circle cx="40" cy="76" r="1.8"/></g>'
    + '<circle cx="80" cy="30" r="13" fill="#e9e4dc"/><circle cx="80" cy="30" r="13" fill="none" stroke="#b9b1a6" stroke-width="1.4"/>'
    + '<circle cx="49" cy="98" r="6" fill="#e6c6a2"/><circle cx="111" cy="98" r="6" fill="#e6c6a2"/>'
    + '<ellipse cx="80" cy="92" rx="28" ry="30" fill="#f0d6b6"/><ellipse cx="80" cy="112" rx="21" ry="16" fill="#f0d6b6"/>'
    + '<g stroke="#9a8b78" stroke-width="2.4" stroke-linecap="round" fill="none">' + e.celles + '</g>'
    + '<g fill="none" stroke="#e6b455" stroke-width="2.2"><circle cx="67" cy="93" r="9.6"/><circle cx="93" cy="93" r="9.6"/>'
    + '<path d="M76.6 93h6.8"/><path d="M57.4 91l-8-3"/><path d="M102.6 91l8-3"/></g>'
    + e.ulls
    + '<path d="M80 99v9q-3 3-7 3" fill="none" stroke="#c39a76" stroke-width="1.8" stroke-linecap="round"/>'
    + e.boca
    + '<g fill="#e08a86" opacity=".3"><circle cx="58" cy="108" r="6"/><circle cx="102" cy="108" r="6"/></g>'
    + '<path d="M38 170q3-34 42-34t42 34z" fill="#2f4a3c"/>'
    + '</svg>';
}

/* ─────────────────────────── la peça ─────────────────────────── */

export class TargetaPresentacio {
  /**
   * @param {object} ctx
   * @param {object} [opcions]
   * @param {HTMLElement|null} [opcions.contenidor]
   * @param {boolean} [opcions.pausa] demanar la pausa suau al joc (per defecte sí)
   */
  constructor(ctx, { contenidor = null, pausa = true, recursos = null } = {}) {
    this.ctx = ctx;
    // Els retrats pintats formen part de la targeta; si algun recurs falla,
    // `_pintaImatge` conserva el dibuix SVG com a reserva.
    this.recursos = recursos === null ? 'recursos/' : String(recursos);
    this.doc = ctx.doc ?? (typeof document !== 'undefined' ? document : null);
    this.contenidor = contenidor;
    this.pausa = !!pausa;
    this._cua = [];
    this._oberta = null;
    this._vistes = new Set();      // «no tornes a mostrar-ho»
    this._focusPrevi = null;
    this._muntat = false;
    if (this.doc) this.muntar();
  }

  /* ── muntatge ─────────────────────────────────────────────────── */

  muntar() {
    const d = this.doc;
    if (!d?.createElement) return null;
    if (!this._estilPosat) {
      const e = d.createElement('style');
      e.id = 'fets-targeta-estil';
      e.textContent = CSS;
      (d.head ?? d.body)?.appendChild?.(e);
      this._estilPosat = true;
    }
    let capa = d.getElementById?.('fets-targeta');
    if (!capa) {
      capa = d.createElement('div');
      capa.id = 'fets-targeta';
      capa.className = 'fets-targeta';
      capa.hidden = true;
      capa.innerHTML = `
        <div class="fets-targeta__vel" data-tanca="1"></div>
        <div class="fets-targeta__caixa" role="dialog" aria-modal="true" aria-labelledby="fets-targeta-nom">
          <button class="fets-targeta__creu" type="button" aria-label="${esc(TEXT.tancar)}" data-tanca="1">×</button>
          <div class="fets-targeta__col fets-targeta__col--iaia">
            <div class="fets-targeta__iaia"></div>
          </div>
          <div class="fets-targeta__dalt">
            <span class="fets-targeta__etiqueta"></span>
            <h2 class="fets-targeta__nom" id="fets-targeta-nom"></h2>
          </div>
          <div class="fets-targeta__col fets-targeta__col--retrat">
            <div class="fets-targeta__retrat"></div>
          </div>
          <div class="fets-targeta__text"></div>
          <div class="fets-targeta__peu">
            <label class="fets-targeta__oblida">
              <input type="checkbox" class="fets-targeta__casella">
              <span>${esc(TEXT.oblida)}</span>
            </label>
            <button class="fets-targeta__boto" type="button">${esc(TEXT.boto)}</button>
          </div>
        </div>`;
      (this.contenidor ?? d.body)?.appendChild?.(capa);
      capa.addEventListener('click', (ev) => {
        if (ev.target?.dataset?.tanca) this.tancar();
        if (ev.target?.classList?.contains('fets-targeta__boto')) this.tancar();
      });
      this._escoltaTecles(d);
    }
    this.capa = capa;
    this._muntat = true;
    return capa;
  }

  _escoltaTecles(d) {
    if (this._tecles) return;
    this._tecles = (ev) => {
      if (!this._oberta) return;
      if (ev.key === 'Escape') { ev.preventDefault(); this.tancar(); }
      if (ev.key === 'Enter' || ev.key === ' ') {
        const actiu = d.activeElement;
        if (!actiu || actiu === d.body || actiu.closest?.('.fets-targeta__boto')) {
          ev.preventDefault();
          this.tancar();
        }
      }
    };
    (d.defaultView ?? globalThis).addEventListener?.('keydown', this._tecles);
  }

  /* ── dades ────────────────────────────────────────────────────── */

  /** Una clau de text amb `ctx.t`; si no hi és, el recanvi. */
  text(clau, recanvi = '') {
    let t = null;
    try { t = this.ctx?.t?.(clau); } catch { t = null; }
    if (!t || t === clau) return recanvi;
    return t;
  }

  nom(tipus) {
    return this.text('monstre.' + tipus + '.nom', '')
      || this.text('heroi.' + tipus + '.nom', '')
      || String(tipus).replace(/_/g, ' ');
  }

  classe(tipus) {
    if (RETRATS[tipus]?.classe) return RETRATS[tipus].classe;
    const atr = this.ctx?.dades?.equilibri?.atraccio ?? {};
    return atr[tipus] ? 'monstre' : 'xiquet';
  }

  /** Les tres línies: qui és, què fa i què necessita (o de què té por). */
  linies(tipus) {
    const cls = this.classe(tipus);
    const out = [];
    if (cls === 'monstre') {
      const qui = this.text('mentora.arriba.' + tipus, '')
        || this.text('monstre.' + tipus + '.desc', '')
        || this.text('targeta.' + tipus + '.qui', '');
      const fa = this.text('monstre.' + tipus + '.desc', '');
      if (qui) out.push({ clau: 'qui', text: qui });
      if (fa && fa !== qui) out.push({ clau: 'fa', text: fa });
      const necessita = this.necessita(tipus);
      if (necessita) out.push({ clau: 'necessita', text: necessita });
    } else {
      const qui = this.text('heroi.' + tipus + '.desc', '')
        || this.text('targeta.' + tipus + '.qui', '');
      if (qui) out.push({ clau: 'qui', text: qui });
      const fa = this.text('targeta.' + tipus + '.fa', '') || this._faXiquet(tipus);
      if (fa) out.push({ clau: 'fa', text: fa });
      const por = this.text('targeta.' + tipus + '.por', '') || this._por(tipus);
      if (por) out.push({ clau: 'por', text: por });
      out.push({ clau: 'entra', text: this.text('targeta.' + tipus + '.entra', TEXT.entraPortal) });
    }
    return out;
  }

  /** «Necessita: Sala de Rondalles, 9 caselles» — dels números del joc. */
  necessita(tipus) {
    const atr = this.ctx?.dades?.equilibri?.atraccio?.[tipus];
    const sales = atr?.sales;
    if (!sales) return TEXT.senseSala;
    const parts = Object.entries(sales).map(([sala, n]) => {
      const nom = this.text('sala.' + sala + '.nom', sala);
      return emplena(n === 1 ? '{sala}, 1 casella' : '{sala}, {n} caselles', { sala: nom, n });
    });
    return parts.join(' i ');
  }

  _faXiquet(tipus) {
    const objectiu = this.ctx?.dades?.equilibri?.herois?.[tipus]?.objectiu;
    if (objectiu === 'sac') return 'Ve a buidar-te el Sac dels caramels.';
    if (objectiu === 'monstres') return 'Ve a pegar: és dels que no s’espanten fàcilment.';
    if (objectiu === 'suport') return 'Ajuda la colla: si pot, et desfarà el pla.';
    return this.text('targeta.' + tipus + '.fa', '');
  }

  _por(tipus) {
    const t = this.ctx?.dades?.equilibri?.por?.[tipus];
    if (typeof t === 'string') return t;
    return TEXT.porBuit;
  }

  expressio(tipus, entrada) {
    return entrada?.expressio ?? EXPRESSIO[tipus] ?? 'explicant';
  }

  /* ── mostrar i amagar ─────────────────────────────────────────── */

  /**
   * @param {object|string} entrada `{ tipus }` o directament el tipus
   * @param {object} [opcions] `{ forcar }` mostra-ho encara que estiga marcat
   */
  mostrar(entrada, { forcar = false } = {}) {
    const dades = typeof entrada === 'string' ? { tipus: entrada } : { ...(entrada ?? {}) };
    const tipus = dades.tipus;
    if (!tipus) return false;
    if (!forcar && this._vistes.has(tipus)) return false;
    if (this._oberta) {
      if (this._oberta.tipus === tipus) return false;
      this._cua.push(dades);
      return true;
    }
    this._pinta(dades);
    this._oberta = dades;
    this.capa.hidden = false;
    this.capa.dataset.tipus = tipus;
    this.capa.dataset.classe = this.classe(tipus);
    this._pausa(true);
    try {
      this._focusPrevi = this.doc.activeElement;
      this.capa.querySelector('.fets-targeta__boto')?.focus?.({ preventScroll: true });
    } catch { /* sense focus, no passa res */ }
    return true;
  }

  /** Tanca la targeta (i passa a la següent de la cua, si n'hi ha). */
  tancar() {
    if (!this._oberta) return false;
    if (this.capa?.querySelector?.('.fets-targeta__casella')?.checked) {
      this._vistes.add(this._oberta.tipus);
      this._marcaVista(this._oberta.tipus);
    }
    this.capa.hidden = true;
    const tancada = this._oberta;
    this._oberta = null;
    this._pausa(false);
    try { this._focusPrevi?.focus?.({ preventScroll: true }); } catch { /* res */ }
    const seguent = this._cua.shift();
    if (seguent) this.mostrar(seguent);
    return !!tancada;
  }

  _pausa(actiu) {
    if (!this.pausa) return;
    try { this.ctx?.bus?.emit?.('pausa', { actiu, motiu: 'targeta' }); } catch { /* res */ }
  }

  _pinta(dades) {
    const tipus = dades.tipus;
    const cls = this.classe(tipus);
    const q = (s) => this.capa.querySelector(s);
    this._pintaImatge(q('.fets-targeta__iaia'), urlIaiaExplicant(''),
      () => svgIaia('explicant', 150));
    if (RETRATS_V1.has(tipus) && this.recursos === 'recursos/') {
      this._pintaImatge(q('.fets-targeta__retrat'), urlRetratPintat(tipus, 'recursos_v1/'),
        () => svgRetrat(tipus, 132), true);
    } else {
      this._pintaImatge(q('.fets-targeta__retrat'), urlRetratPintat(tipus, ''),
        () => svgRetrat(tipus, 132));
    }
    q('.fets-targeta__etiqueta').textContent = cls === 'monstre' ? TEXT.etiquetaMonstre : TEXT.etiquetaXiquet;
    q('.fets-targeta-nom, .fets-targeta__nom').textContent = dades.nom ?? this.nom(tipus);
    const cos = q('.fets-targeta__text');
    cos.innerHTML = '';
    const linies = dades.linies ?? this.linies(tipus);
    for (const l of linies) {
      if (!l?.text) continue;
      const p = this.doc.createElement('p');
      p.className = 'fets-targeta__linia';
      p.dataset.clau = l.clau;
      p.innerHTML = '<span class="fets-targeta__titol">' + esc(this.titolClau(l.clau)) + '</span>'
        + '<span class="fets-targeta__cos">' + esc(l.text) + '</span>';
      cos.appendChild(p);
    }
    const casella = q('.fets-targeta__casella');
    if (casella) casella.checked = this._vistes.has(tipus);
  }

  /**
   * Posa la imatge de veritat si n'hi ha i, si no arriba, el dibuix en línia.
   * El canvi es fa dins del mateix `onerror`: el jugador no veu cap forat.
   */
  _pintaImatge(caixa, cami, dibuix, rutaCompleta = false) {
    if (!caixa) return;
    if (!this.recursos) { caixa.innerHTML = dibuix(); return; }
    const src = rutaCompleta ? cami : (this.recursos + cami);
    caixa.innerHTML = '<img class="fets-targeta__img" alt="" src="' + esc(src) + '">';
    const img = caixa.querySelector('img');
    if (!img) { caixa.innerHTML = dibuix(); return; }
    const canvia = () => { caixa.innerHTML = dibuix(); };
    img.addEventListener('error', canvia, { once: true });
    // Si la imatge ja havia fallat abans que escoltarem, també.
    if (img.complete && img.naturalWidth === 0) canvia();
  }

  titolClau(clau) {
    return {
      qui: this.text('ui.targeta.qui', TEXT.qui),
      fa: this.text('ui.targeta.fa', TEXT.fa),
      necessita: this.text('ui.targeta.necessita', TEXT.necessita),
      por: this.text('ui.targeta.por', TEXT.por),
      entra: this.text('ui.targeta.entra', TEXT.entra),
    }[clau] ?? '';
  }

  /* ── estat i memòria ──────────────────────────────────────────── */

  vist(tipus) { return this._vistes.has(tipus); }

  oblidar(tipus) {
    this._vistes.delete(tipus);
    try { delete this.ctx?.estat?.flags?.['ui.targeta.vista.' + tipus]; } catch { /* res */ }
    return this;
  }

  oblidarTot() {
    for (const t of [...this._vistes]) this.oblidar(t);
    return this;
  }

  _marcaVista(tipus) {
    try { if (this.ctx?.estat?.flags) this.ctx.estat.flags['ui.targeta.vista.' + tipus] = true; } catch { /* res */ }
  }

  estat() {
    return {
      muntat: this._muntat,
      oberta: !!this._oberta,
      tipus: this._oberta?.tipus ?? null,
      cua: this._cua.length,
      vistes: [...this._vistes],
      linies: this.capa ? this.capa.querySelectorAll('.fets-targeta__linia').length : 0,
      retrat: !!(this.capa?.querySelector?.('.fets-targeta__retrat img')
        || this.capa?.querySelector?.('.fets-targeta__retrat svg')),
      imatge: this.capa?.querySelector?.('.fets-targeta__retrat img')?.getAttribute('src') ?? null,
      iaia: this.capa?.querySelector?.('.fets-targeta__iaia svg')?.getAttribute('viewBox') ?? null,
      iaiaImatge: this.capa?.querySelector?.('.fets-targeta__iaia img')?.getAttribute('src') ?? null,
    };
  }

  destruir() {
    try { (this.doc?.defaultView ?? globalThis).removeEventListener?.('keydown', this._tecles); } catch { /* res */ }
    this._tecles = null;
    this.capa?.remove?.();
    this.capa = null;
    this._muntat = false;
    this._oberta = null;
    this._cua = [];
  }
}

/* ─────────────────────────── estil ─────────────────────────── */
/* Sense accents greus als comentaris: això viu dins d'una plantilla JS. */

export const CSS = `
.fets-targeta{position:fixed;inset:0;z-index:40;display:grid;place-items:center;
  font-family:system-ui,-apple-system,'Segoe UI',sans-serif}
/* el display de dalt guanya a la regla del navegador per a [hidden]: s'ha de dir */
.fets-targeta[hidden]{display:none}
.fets-targeta__vel{position:absolute;inset:0;background:rgba(10,7,14,.66);
  backdrop-filter:blur(2px);animation:fets-vel .18s ease-out}
.fets-targeta__caixa{position:relative;width:min(760px,92vw);max-height:92vh;overflow:auto;
  display:grid;grid-template-columns:150px 1fr 150px;
  grid-template-areas:"iaia dalt retrat" "iaia text retrat" "peu peu peu";
  gap:6px 18px;padding:20px 22px 16px;
  background:linear-gradient(160deg,#241a30,#1a1322 60%);
  border:1px solid #4b3760;border-radius:14px;
  box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.06);
  animation:fets-tx .22s cubic-bezier(.2,.9,.25,1)}
.fets-targeta__col--iaia{grid-area:iaia;align-self:end}
.fets-targeta__col--retrat{grid-area:retrat;align-self:start}
.fets-targeta__iaia svg{display:block;width:100%;height:auto;border-radius:10px;
  border:1px solid #4b3760;animation:fets-iaia .26s ease-out}
.fets-targeta__retrat{display:grid;place-items:center;padding:10px 0;
  animation:fets-llisca .28s cubic-bezier(.2,.9,.25,1)}
.fets-targeta__retrat svg{display:block;width:100%;max-width:132px;height:auto;
  filter:drop-shadow(0 8px 20px rgba(0,0,0,.5))}
.fets-targeta__img{display:block;width:132px;height:132px;object-fit:cover;border-radius:50%;
  border:2px solid #4b3760;background:#1a1322;
  filter:drop-shadow(0 8px 20px rgba(0,0,0,.5))}
.fets-targeta__col--iaia .fets-targeta__img{width:100%;height:auto;border-radius:10px;border-width:1px}
.fets-targeta__dalt{grid-area:dalt;display:flex;flex-direction:column;gap:4px;min-width:0}
.fets-targeta__etiqueta{font:600 11px/1 system-ui;letter-spacing:.14em;text-transform:uppercase;
  color:#c9a24a}
.fets-targeta__nom{margin:0;font-size:30px;line-height:1.1;color:#f6eeda;
  text-wrap:balance}
.fets-targeta__text{grid-area:text;display:flex;flex-direction:column;gap:8px;min-width:0}
.fets-targeta__linia{margin:0;font-size:14px;line-height:1.45;color:#ddd3ea}
.fets-targeta__titol{display:block;font:700 10px/1.6 system-ui;letter-spacing:.12em;
  text-transform:uppercase;color:#9f8ab8}
.fets-targeta__cos{display:block}
.fets-targeta__linia[data-clau="necessita"] .fets-targeta__cos{color:#ffd889}
.fets-targeta__linia[data-clau="por"] .fets-targeta__cos{color:#ffb4a8}
.fets-targeta__peu{grid-area:peu;display:flex;align-items:center;justify-content:space-between;
  gap:12px;margin-top:10px;padding-top:12px;border-top:1px solid #3a2c4a;flex-wrap:wrap}
.fets-targeta__oblida{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#a896be;
  cursor:pointer;min-height:44px}
.fets-targeta__oblida input{width:18px;height:18px;accent-color:#c9a24a}
.fets-targeta__boto{min-height:44px;padding:0 22px;border-radius:10px;cursor:pointer;
  border:1px solid #c9a24a;background:linear-gradient(#3a2a12,#2a1d0c);color:#ffe6ad;
  font:700 15px/1 system-ui;letter-spacing:.02em}
.fets-targeta__boto:hover{background:linear-gradient(#4a3517,#33240f)}
.fets-targeta__creu{position:absolute;right:10px;top:8px;width:34px;height:34px;border-radius:8px;
  border:1px solid #4b3760;background:rgba(20,14,28,.7);color:#c7b8d8;font:400 20px/1 system-ui;
  cursor:pointer}
.fets-targeta__creu:hover{border-color:#c9a24a;color:#ffe6ad}
@keyframes fets-tx{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}
@keyframes fets-vel{from{opacity:0}to{opacity:1}}
@keyframes fets-llisca{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:none}}
@keyframes fets-iaia{from{opacity:0;transform:translateX(-18px)}to{opacity:1;transform:none}}
@media (max-width:620px){
  .fets-targeta__caixa{grid-template-columns:64px 1fr 64px;
    grid-template-areas:"iaia dalt retrat" "text text text" "peu peu peu";
    padding:16px 14px 12px;gap:8px 10px;width:94vw}
  .fets-targeta__nom{font-size:23px}
  .fets-targeta__linia{font-size:13.5px}
  .fets-targeta__boto{width:100%}
  .fets-targeta__peu{justify-content:center}
}
@media (prefers-reduced-motion:reduce){
  .fets-targeta__caixa,.fets-targeta__vel,.fets-targeta__retrat,.fets-targeta__iaia svg{animation:none}
}
`;

export default { TargetaPresentacio, RETRATS, IAIA, EXPRESSIO, TEXT, CSS, svgRetrat, svgIaia };
