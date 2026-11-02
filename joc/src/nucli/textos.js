/**
 * Accés als textos del joc (joc/dades/textos_va.json). Propietari: COORDINADOR.
 * Tot el text visible passa per ací: cap mòdul escriu frases dins del codi.
 *
 *   ctx.t('sala.cau.nom')                    → "Cau"
 *   ctx.t('ui.caramels', { n: 1500 })        → "1500 caramels"
 *   ctx.t('mentora.inici')                   → si el valor és una llista, en tria un a l'atzar
 *   ctx.t.llista('mentora.inici')            → la llista sencera
 *   ctx.t.te('clau')                         → true/false
 *
 * Una clau que no existix torna «⟨clau⟩» i avisa una sola vegada per consola.
 */
export function crearTextos(diccionari = {}, atzar = Math.random) {
  const avisats = new Set();

  const buscar = (clau) => {
    if (Object.prototype.hasOwnProperty.call(diccionari, clau)) return diccionari[clau];
    // També accepta JSON niat: { "sala": { "cau": { "nom": "Cau" } } }
    let node = diccionari;
    for (const part of clau.split('.')) {
      if (node && typeof node === 'object' && part in node) node = node[part];
      else return undefined;
    }
    return node;
  };

  const omplir = (text, params) =>
    String(text).replace(/\{(\w+)\}/g, (m, nom) => (params && nom in params ? String(params[nom]) : m));

  const t = (clau, params) => {
    let valor = buscar(clau);
    if (valor === undefined || valor === null || typeof valor === 'object' && !Array.isArray(valor)) {
      if (!avisats.has(clau)) { avisats.add(clau); console.warn(`[textos] falta la clau «${clau}»`); }
      return `⟨${clau}⟩`;
    }
    if (Array.isArray(valor)) valor = valor.length ? valor[Math.floor(atzar() * valor.length)] : '';
    return omplir(valor, params);
  };

  t.llista = (clau, params) => {
    const valor = buscar(clau);
    if (Array.isArray(valor)) return valor.map((v) => omplir(v, params));
    if (typeof valor === 'string') return [omplir(valor, params)];
    return [];
  };

  t.te = (clau) => {
    const v = buscar(clau);
    return v !== undefined && v !== null && (typeof v !== 'object' || Array.isArray(v));
  };

  t.claus = () => Object.keys(diccionari);

  return t;
}
