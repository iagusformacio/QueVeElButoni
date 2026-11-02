/**
 * Prova de propietats: comparem l'avís de connectivitat conservador amb
 * cerques A* completes, en mapes sintètics amb boira, bloquejos de casella i terreny PORTA_HEROIS.
 * Servei de trampes simulat que pot bloquejar segons l’entitat; portes enemigues de cost finit simulades. No prova el servei real ni substituïx el navegador.
 * node proves/connectivitat_trampes_fuzz.mjs [nombre_de_mapes]
 */
import { dades } from './arnes.mjs';
import { crearContext, TERRENY, MONSTRE } from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';
const total=Number(process.argv[2]??10000);
if(!Number.isInteger(total)||total<1||total>1000000) throw Error('nombre de mapes invàlid');
let state=0x73ab50d1;
function rnd(){state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;}
const ctx=crearContext(structuredClone(dades),{llavor:5,prova:true});
for(const m of jugabilitat)m.init?.(ctx);
ctx.iniciarPartida();
const mapa=ctx.mapa, bs=ctx.entitats.perTipus(MONSTRE.BUTONI), camins=ctx.serveis.obtenir('joc.camins'), tauler=ctx.serveis.obtenir('joc.tasques');
const trampa=new Uint8Array(mapa.amplada*mapa.alcada);
camins._serveiTrampes={bloquejaCami:(x,z,ent)=>mapa.dins(x,z) && trampa[mapa.idx(x,z)]>0 && ((trampa[mapa.idx(x,z)]+(ent?.id??0))%3!==0)};
camins._serveiPortes={esEnemiga:(x,z)=>mapa.terreny(x,z)===TERRENY.PORTA_HEROIS};
let accessibles=0,aillades=0,senseCara=0,comprovacions=0,optimistes=0;
const t0=performance.now();
for(let seed=0;seed<total;seed++) {
  // Escriptura directa NOMÉS al fixture sintètic, per a no emetre centenars
  // de milers d'esdeveniments al bus (no és una modificació de producció).
  mapa._terreny.fill(TERRENY.ROCA);mapa._revelat.fill(1);mapa._bloquejat.fill(0);mapa._marca.fill(0);trampa.fill(0);
  for(let z=4;z<=19;z++)for(let x=4;x<=19;x++) {
    const v=rnd();const i=mapa.idx(x,z);
    mapa._terreny[i]=v<0.52 ? TERRENY.SOL : (v<0.59 ? TERRENY.AIGUA : (v<0.64 ? TERRENY.PORTA_HEROIS : TERRENY.ROCA));
    mapa._revelat[i]=rnd() < 0.87 ? 1 : 0;
    mapa._bloquejat[i]=rnd() < 0.07 ? 1 : 0;
    trampa[i]=rnd()<0.20 ? 1+Math.floor(rnd()*3) : 0;
  }
  for(const b of bs) {
    const x=4+Math.floor(rnd()*16),z=4+Math.floor(rnd()*16);
    mapa._terreny[mapa.idx(x,z)]=TERRENY.SOL;mapa._revelat[mapa.idx(x,z)]=1;mapa._bloquejat[mapa.idx(x,z)]=0;b.x=x+0.5;b.z=z+0.5;b.enMa=false;
  }
  const gx=5+Math.floor(rnd()*14),gz=5+Math.floor(rnd()*14);
  // No canviar sota un Butoni: calen orígens vàlids per a la comparació.
  if(bs.some(b=>Math.floor(b.x)===gx&&Math.floor(b.z)===gz)){seed--;continue;}
  mapa._terreny[mapa.idx(gx,gz)]=TERRENY.TERRA;mapa._revelat[mapa.idx(gx,gz)]=1;mapa._bloquejat[mapa.idx(gx,gz)]=0;
  mapa._marca[mapa.idx(gx,gz)]=1;
  camins.invalidar();
  const abast=tauler._abastButonis();
  if(!abast)throw Error(`llavor ${seed}: no hi ha orígens`);
  const prop=tauler._caraEnAbast(gx,gz,abast);
  const teCara=tauler._teAcces(gx,gz);
  let arriba=false;
  for(const b of bs){
    const c=camins.trobarCami({x:b.x,z:b.z},{x:gx,z:gz},{adjacent:true,parcial:false},b);
    if(c){
      const ult=c.at(-1);
      if(Math.abs(ult.x-gx)+Math.abs(ult.z-gz)!==1)throw Error(`llavor ${seed}: A* estricte ha retornat ruta incompleta`);
      arriba=true;
    }
    comprovacions++;
  }
  if(!prop&&arriba)throw Error(`llavor ${seed}: fals avís, abast=${prop} A*=${arriba} destí=${gx},${gz}`);
  if(prop&&!arriba)optimistes++;
  if(!teCara)senseCara++;else if(arriba)accessibles++;else aillades++;
  if((seed+1)%2000===0)console.log(JSON.stringify({mapes:seed+1,accessibles,aillades,senseCara,comprovacions,optimistes,segons:+((performance.now()-t0)/1000).toFixed(2)}));
}
console.log(JSON.stringify({resultat:'OK',mapes:total,accessibles,aillades,senseCara,comprovacions,optimistes,segons:+((performance.now()-t0)/1000).toFixed(2)}));
