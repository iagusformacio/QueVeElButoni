/** R14.7: avisos conservadors per a illes de sòl desconnectades.
 * Fixtures sintètics; no és prova de navegador/GPU.
 */
import { prova, cert, igual, dades, resum } from './arnes.mjs';
import { crearContext, Bucle, EV, TERRENY, MONSTRE } from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';

function escenari() {
  const ctx=crearContext(structuredClone(dades),{llavor:5,prova:true});
  for (const m of jugabilitat) m.init?.(ctx);
  ctx.iniciarPartida();
  const mapa=ctx.mapa;
  for(let z=6;z<=10;z++)for(let x=6;x<=10;x++){
    mapa.posarTerreny(x,z,TERRENY.ROCA);
    mapa.posarRevelat(x,z,true);
    mapa.posarBloquejat(x,z,false);
  }
  mapa.posarTerreny(8,8,TERRENY.SOL);
  mapa.posarTerreny(9,8,TERRENY.TERRA);
  mapa.posarMarca(9,8,true);
  const tauler=ctx.serveis.obtenir('joc.tasques');
  const avis=[];
  ctx.bus.on(EV.MENTORA,d=>{if(d?.clau==='mentora.paret_sense_pas')avis.push(d)});
  return {ctx,mapa,tauler,avis,bucle:new Bucle(ctx,jugabilitat)};
}
const conte=(t,x=9,z=8)=>t.senseAcces.some(p=>p.x===x&&p.z===z);
function passets(b, s) { for(let i=0;i<Math.round(s/0.05);i++)b.pas(0.05); }

prova('illa amb veí caminable però sense ruta: avís i tasca preservada',()=>{
  const {ctx,mapa,tauler,avis,bucle}=escenari();
  const camins=ctx.serveis.obtenir('joc.camins');
  for(const b of ctx.entitats.perTipus(MONSTRE.BUTONI))
    igual(camins.trobarCami({x:b.x,z:b.z},{x:9,z:8},{adjacent:true,parcial:false},b),null);
  cert(mapa.esCaminable(8,8));
  passets(bucle,2);
  cert(conte(tauler),'paret aïllada no identificada');
  cert(tauler.perId.has('cavar:9,8'),'la tasca no s’ha de perdre');
  igual(avis.length,1,'un avís');
  cert(avis[0].text.length <= 140);
});

prova('paret accessible normal: no hi ha avís fals',()=>{
  const {mapa,tauler}=escenari();
  mapa.posarMarca(9,8,false);
  mapa.posarMarca(24,20,true);
  tauler.refrescar();
  cert(tauler.perId.has('cavar:24,20'));
  cert(!conte(tauler,24,20));
});

prova('canvi de mapa: si s’obri un passadís la paret deixa d’estar aïllada',()=>{
  const {mapa,tauler}=escenari();
  tauler.refrescar();cert(conte(tauler));
  for(let x=8;x<=24;x++){mapa.posarTerreny(x,8,TERRENY.SOL);mapa.posarRevelat(x,8,true);mapa.posarBloquejat(x,8,false);}
  for(let z=8;z<=21;z++){mapa.posarTerreny(24,z,TERRENY.SOL);mapa.posarRevelat(24,z,true);mapa.posarBloquejat(24,z,false);}
  // El corredor original travessa (9,8), així que tornem a crear la paret
  // i unim l'illa per la seua cara nord en compte de travessar-la.
  mapa.posarTerreny(9,8,TERRENY.TERRA);mapa.posarMarca(9,8,true);
  for(let x=8;x<=24;x++){mapa.posarTerreny(x,7,TERRENY.SOL);mapa.posarRevelat(x,7,true);mapa.posarBloquejat(x,7,false);}
  tauler.refrescar();cert(!conte(tauler),'no s’ha invalidat la connectivitat');
});

prova('si un Butoni ja és a l’illa, no s’avisa',()=>{
  const {ctx,tauler}=escenari();
  const b=ctx.entitats.perTipus(MONSTRE.BUTONI)[0];b.x=8.5;b.z=8.5;
  tauler.refrescar();cert(!conte(tauler),'una sola font a l’illa fa accessible la paret');
});

prova('cap Butoni a terra: no s’inventa un diagnòstic de connectivitat',()=>{
  const {ctx,tauler}=escenari();
  for(const b of ctx.entitats.perTipus(MONSTRE.BUTONI))b.enMa=true;
  tauler.refrescar();cert(!conte(tauler),'sense fonts s’ha d’abstindre');
});

prova('sense cap veí caminable continua avisant encara sense Butonis a terra',()=>{
  const {ctx,mapa,tauler}=escenari();
  for(const b of ctx.entitats.perTipus(MONSTRE.BUTONI))b.enMa=true;
  mapa.posarTerreny(8,8,TERRENY.ROCA);
  tauler.refrescar();cert(conte(tauler));
});

prova('l’avís d’illa no es repetix abans dels 20 s',()=>{
  const {avis,bucle}=escenari();
  passets(bucle,2);igual(avis.length,1);
  passets(bucle,15);igual(avis.length,1);
  passets(bucle,5);igual(avis.length,2);
});

resum();
