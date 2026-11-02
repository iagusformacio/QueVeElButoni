/** Regressió: un camí parcial en memòria cau no és un camí complet. */
import { prova, cert, igual, dades, resum } from './arnes.mjs';
import { crearContext, TERRENY, MONSTRE } from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';

function escenari() {
  const ctx=crearContext(structuredClone(dades),{llavor:5,prova:true});
  for(const m of jugabilitat)m.init?.(ctx);
  ctx.iniciarPartida();
  const m=ctx.mapa;
  for(let z=6;z<=10;z++)for(let x=6;x<=10;x++){
    m.posarTerreny(x,z,TERRENY.ROCA);m.posarRevelat(x,z,true);m.posarBloquejat(x,z,false);
  }
  m.posarTerreny(8,8,TERRENY.SOL);m.posarTerreny(9,8,TERRENY.TERRA);
  return {ctx, camins:ctx.serveis.obtenir('joc.camins'), b:ctx.entitats.perTipus(MONSTRE.BUTONI)[0]};
}
prova('un resultat parcial en cau no pot satisfer una petició de camí complet',()=>{
  const {camins,b}=escenari(), inici={x:b.x,z:b.z}, desti={x:9,z:8};
  const parcial=camins.trobarCami(inici,desti,{adjacent:true,parcial:true},b);
  cert(Array.isArray(parcial)&&parcial.length>0,'el camí parcial ha d’existir');
  const final=parcial[parcial.length-1];
  cert(Math.abs(final.x-desti.x)+Math.abs(final.z-desti.z)!==1,'el parcial no arriba al costat');
  igual(camins.trobarCami(inici,desti,{adjacent:true,parcial:false},b),null,'no existix cap camí complet');
});
prova('una cerca completa fallida no impedix demanar un camí parcial',()=>{
  const {camins,b}=escenari(), inici={x:b.x,z:b.z}, desti={x:9,z:8};
  igual(camins.trobarCami(inici,desti,{adjacent:true,parcial:false},b),null);
  cert(Array.isArray(camins.trobarCami(inici,desti,{adjacent:true,parcial:true},b)));
});
prova('un camí complet accessible es conserva en peticions consecutives',()=>{
  const {camins,b}=escenari(), inici={x:b.x,z:b.z},desti={x:24,z:20};
  for (const parcial of [true,false,true,false]) {
    const c=camins.trobarCami(inici,desti,{adjacent:true,parcial},b);
    cert(Array.isArray(c)&&c.length>0,'falta el camí');
    const f=c[c.length-1];igual(Math.abs(f.x-desti.x)+Math.abs(f.z-desti.z),1);
  }
});
resum();
