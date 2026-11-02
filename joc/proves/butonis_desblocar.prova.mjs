/** Regressions de _desblocarParetAdjacent: no s'esborren altres esperes. */
import { prova, cert, igual, dades, resum } from './arnes.mjs';
import { crearContext, MONSTRE } from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';
function fixture(){
 const ctx=crearContext(structuredClone(dades),{llavor:5,prova:true});
 for(const m of jugabilitat)m.init?.(ctx);ctx.iniciarPartida();
 const b=ctx.entitats.perTipus(MONSTRE.BUTONI)[0];b.x=24.5;b.z=21.5;
 const tauler=ctx.serveis.obtenir('joc.tasques');
 const api=ctx.serveis.obtenir('joc.butonis');
 ctx.mapa.posarMarca(24,20,true);ctx.mapa.posarMarca(28,24,true);tauler.refrescar();
 b.dades.fallides={'cavar:24,20':6,'cavar:28,24':6,'colonitzar:24,21':6};
 return {ctx,b,tauler,api};
}
prova('només lleva espera a la paret marcada, accessible i en abast',()=>{
 const {ctx,b,api}=fixture();api._desblocarParetAdjacent(b,ctx.estat.temps.segons);
 cert(!('cavar:24,20' in b.dades.fallides));igual(b.dades.fallides['cavar:28,24'],6);igual(b.dades.fallides['colonitzar:24,21'],6);
});
prova('conserva l’espera de paret ocupada sense places',()=>{
 const {ctx,b,tauler,api}=fixture();const t=tauler.perId.get('cavar:24,20');
 cert(t);for(let i=0;i<t.maxim;i++)t.reservats.add(1000+i);
 api._desblocarParetAdjacent(b,ctx.estat.temps.segons);igual(b.dades.fallides[t.id],6);
});
prova('no allibera espera si està fora de la distància real de treball',()=>{
 const {ctx,b,api}=fixture();b.x=24.99;b.z=21.99;
 api._desblocarParetAdjacent(b,ctx.estat.temps.segons);igual(b.dades.fallides['cavar:24,20'],6);
});
prova('la diagonal no compta com adjacència ortogonal',()=>{
 const {ctx,b,api}=fixture();b.x=23.5;b.z=21.5;
 api._desblocarParetAdjacent(b,ctx.estat.temps.segons);igual(b.dades.fallides['cavar:24,20'],6);
});
prova('una paret desmarcada no perd l’espera',()=>{
 const {ctx,b,api}=fixture();ctx.mapa.posarMarca(24,20,false);
 api._desblocarParetAdjacent(b,ctx.estat.temps.segons);igual(b.dades.fallides['cavar:24,20'],6);
});
prova('sense fallides no cal refrescar el tauler',()=>{
 const {ctx,b,tauler,api}=fixture();b.dades.fallides={};tauler._brut=true;
 api._desblocarParetAdjacent(b,ctx.estat.temps.segons);igual(tauler._brut,true);
});
resum();
