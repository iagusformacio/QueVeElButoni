/** B10: domini de campanya. No registra mòduls, no carrega el joc ni modifica nucli. */
const CLAU = 'quevebutoni.campanya.v1';
const llista = x => Array.isArray(x) ? [...new Set(x.filter(s => typeof s === 'string' && s.length > 0 && s.length <= 100))] : [];
function estrellesValides(raw, perId) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([id, valor]) =>
    perId.has(id) && Number.isInteger(valor) && valor >= 1 && valor <= 3));
}
export class Campanya {
  constructor(dades, {magatzem, clau = CLAU, fetcher} = {}) {
    if (!Array.isArray(dades?.nivells) || !dades.nivells.length) throw new TypeError('campanya sense nivells');
    this.nivells = structuredClone(dades.nivells);
    this.perId = new Map(this.nivells.map(n => [n.id,n]));
    if (this.perId.size !== this.nivells.length || this.nivells.some(n => !n.id)) throw new Error('id de nivell invàlid o duplicat');
    this.clau = clau; this.fetcher = fetcher; this.persistit = false;
    try { this.magatzem = magatzem === undefined ? globalThis.localStorage : magatzem; } catch { this.magatzem = null; }
    let llegit = null;
    try { llegit = JSON.parse(this.magatzem?.getItem(this.clau) ?? 'null'); } catch { /* primera partida o emmagatzematge blocat */ }
    // Ignorar versions futures: no interpretar ni sobreescriure dades desconegudes.
    this.versioDesconeguda = Number.isInteger(llegit?.versio) && llegit.versio !== 1;
    const guanyats = llista(llegit?.guanyats).filter(id => this.perId.has(id));
    const estreles = estrellesValides(llegit?.estrelles, this.perId);
    // Les victòries anteriors a G01 no tenien nota desada: guanyar ja val 1 estrela.
    for (const id of guanyats) if (!estreles[id]) estreles[id] = 1;
    this.progres = {
      versio: 1,
      guanyats,
      reclutats: llista(llegit?.reclutats),
      investigacions: llista(llegit?.investigacions),
      estrelles: estreles,
    };
    if (this.versioDesconeguda) this.progres = {
      versio: 1, guanyats: [], reclutats: [], investigacions: [], estrelles: {},
    };
  }
  estat() { return structuredClone(this.progres); }
  disponible(id) {
    const n=this.perId.get(id); if(!n) return false;
    const anterior=this.nivells.find(x=>x.desbloqueja===id);
    return (!anterior || this.progres.guanyats.includes(anterior.id)) && (n.requerix??[]).every(x=>this.progres.reclutats.includes(x));
  }
  nivell(id) {const n=this.perId.get(id);return n?structuredClone(n):null;}
  permetMonstre(id,tipus) {const n=this.perId.get(id);return !!n && n.monstres.includes(tipus);}
  guardar() {
    if(this.versioDesconeguda || !this.magatzem?.setItem){this.persistit=false;return false;}
    try {
      // Recupera avanços d'una altra instància abans d'escriure; no resol les
      // escriptures simultànies reals de dues pestanyes (localStorage no és transaccional).
      const desat = JSON.parse(this.magatzem.getItem(this.clau) ?? 'null');
      if (Number.isInteger(desat?.versio) && desat.versio !== 1) { this.versioDesconeguda=true;this.persistit=false;return false; }
      for (const clau of ['guanyats','reclutats','investigacions']) {
        const vells = llista(desat?.[clau]).filter(x => clau !== 'guanyats' || this.perId.has(x));
        this.progres[clau] = [...new Set([...vells,...this.progres[clau]])];
      }
      const millors = estrellesValides(desat?.estrelles, this.perId);
      for (const [id, valor] of Object.entries(this.progres.estrelles)) {
        millors[id] = Math.max(millors[id] ?? 0, valor);
      }
      this.progres.estrelles = millors;
      this.magatzem.setItem(this.clau,JSON.stringify(this.progres));this.persistit=true;return true;
    } catch { this.persistit=false;return false; }
  }
  guanyar(id) {
    if(!this.disponible(id))return false;
    if(!this.progres.guanyats.includes(id)) this.progres.guanyats.push(id);
    this.guardar();return true;
  }
  registrarEstrelles(id, valor) {
    if (!this.perId.has(id) || !Number.isInteger(valor) || valor < 1 || valor > 3) return false;
    this.progres.estrelles[id] = Math.max(this.progres.estrelles[id] ?? 0, valor);
    this.guardar();
    return true;
  }
  reclutar(id) {if(typeof id!=='string'||!id||id.length>100)return false;if(!this.progres.reclutats.includes(id))this.progres.reclutats.push(id);this.guardar();return true;}
  investigar(id) {if(typeof id!=='string'||!id||id.length>100)return false;if(!this.progres.investigacions.includes(id))this.progres.investigacions.push(id);this.guardar();return true;}
  async carregarNivell(id,base='./dades/') {
    if(!this.disponible(id))throw new Error('nivell bloquejat o desconegut');
    const n=this.perId.get(id); if(n.fitxer !== `nivells/${id}.json` || !/^[a-z0-9_]+$/.test(id)) throw new Error('fitxer de nivell invàlid');
    const f=this.fetcher??globalThis.fetch; if(typeof f!=='function')throw new Error('fetch no disponible');
    const r=await f(base+n.fitxer,{cache:'no-cache'});if(!r.ok)throw new Error(`nivell no disponible (${r.status})`);
    const dades = await r.json(); if(dades?.id !== id) throw new Error('id del nivell no correspon'); return dades;
  }
}
