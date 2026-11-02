/** R14.7 · 300 fixtures del nivell real, posicions de partida variades.
 * Butonis col·locats ABANS de marcar; després no es toquen. Temps de joc.
 * Simula repòs, no reprodueix totes les conductes de passeig del navegador.
 */
import { dades } from './arnes.mjs';
import { crearContext, Bucle, MONSTRE, BANDOL, ANIM } from '../src/nucli/index.js';
import jug from '../src/jugabilitat/index.js';
let state=0xab4f517;
const rnd=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
const VEINS=[[1,0],[-1,0],[0,1],[0,-1]];
const N=Number(process.argv[2]??300);
const jitter=process.argv.includes('--posicions-variades');
let max=0,fallades=[],maxEnTots=0;
for(let seed=0;seed<N;seed++){
 const c=crearContext(structuredClone(dades),{llavor:seed+1,prova:true});
 for(const m of jug)m.init?.(c);c.iniciarPartida();
 const bs=c.entitats.perTipus(MONSTRE.BUTONI);if(bs.length!==4)throw Error('fixture: quatre butonis');
 let opcions=[];
 c.mapa.perCada((x,z)=>{
  if(!c.mapa.revelat(x,z)||!c.mapa.esCavable(x,z))return;
  for(const [dx,dz] of VEINS){const fx=x+dx,fz=z+dz;
   if(c.mapa.esSolDe(fx,fz,BANDOL.MONSTRES))opcions.push({x,z,fx,fz});
  }
 });
 // Fisher-Yates amb llavor fixa.
 for(let i=opcions.length-1;i>0;i--){let j=Math.floor(rnd()*(i+1));[opcions[i],opcions[j]]=[opcions[j],opcions[i]];}
 const parets=new Set(),pisos=new Set(),primers=[];
 for(const p of opcions){const k=`${p.x},${p.z}`,f=`${p.fx},${p.fz}`;
  if(parets.has(k)||pisos.has(f))continue;
  parets.add(k);pisos.add(f);primers.push(p);if(primers.length===4)break;
 }
 if(primers.length<4)throw Error(`fixture ${seed}: no hi ha quatre parelles independents`);
 for(let i=0;i<4;i++){const p=primers[i],b=bs[i];const dx=jitter?0.05+rnd()*0.9:0.5, dz=jitter?0.05+rnd()*0.9:0.5; b.x=p.fx+dx;b.z=p.fz+dz;
  if(b.dades.tasca||b.enMa)throw Error(`fixture ${seed}: no ociós`);
 }
 for(const p of opcions){if(parets.size>=6)break;parets.add(`${p.x},${p.z}`);}
 if(parets.size!==6)throw Error(`fixture ${seed}: no hi ha sis parets`);
 const mem=seed%2===1;
 for(const b of bs)if(mem){b.dades.ultimaCerca=c.estat.temps.segons;for(const p of parets)b.dades.fallides[`cavar:${p}`]=6;}
 if(mem)c.serveis.obtenir('joc.tasques')._avis=1.5;
 for(const p of parets){const [x,z]=p.split(',').map(Number);c.mapa.posarMarca(x,z,true);}
 const loop=new Bucle(c,jug), comencen=new Map();
 for(let i=0;i<160&&comencen.size<4;i++){
  loop.tick(0.05);
  for(const b of bs)if(!comencen.has(b.id)&&b.anim===ANIM.CAVAR&&b.dades.tasca?.tipus==='cavar')comencen.set(b.id,+c.estat.temps.segons.toFixed(2));
 }
 const pitjor=Math.max(0,...comencen.values());max=Math.max(max,pitjor);if(comencen.size===4)maxEnTots=Math.max(maxEnTots,pitjor);
 if(comencen.size<4||pitjor>=3)fallades.push({seed,mem,primers,parets:[...parets],temps:[...comencen]});
}
console.log(JSON.stringify({fixtures:N,posicions_variades:jitter,max_comencament_s:max,max_amb_tots:maxEnTots,fallades:fallades.length,fallades_amb_memoria:fallades.filter(f=>f.mem).length,fallades_sense_memoria:fallades.filter(f=>!f.mem).length,sense_tots_després_8s:fallades.filter(f=>f.temps.length<4).length,exemples:fallades.slice(0,3)},null,2));
if(fallades.length)process.exitCode=1;
