/** Proves de lògica aïllada: no certifiquen sincronisme visual ni el navegador. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {nouContext} from './arnes.mjs';
import {Herois} from '../src/jugabilitat/herois.js';
import {EnsurtsR19,INSTANT_BU} from '../src/jugabilitat/ensurts_r19_2c.js';
import {HEROI,MONSTRE,FASE,EV,ITEM} from '../src/nucli/contracte.js';
function escena(){
  const c=nouContext();c.estat.nivell.fase=FASE.JOC;c.estat.temps.pausat=false;
  const h=new Herois(c);c.serveis.registrar('joc.herois',h);
  const v=h.crear(HEROI.CARABASSA,{x:21.5,z:21.5,dades:{carrega:40}});
  const a=c.entitats.crear(MONSTRE.BUBOTA,{x:22,z:21.5,vida:100,vidaMax:100,dades:{}});
  const g=new EnsurtsR19(c),ev=[];
  for(const k of [EV.SO,EV.FX,EV.ENTITAT_FERIDA])c.bus.on(k,x=>ev.push({ev:k,...x}));
  return {c,h,v,a,g,ev};
}
test('500 particions irregulars i pausades: un sol BU, vida intacta i valentia constant durant la pausa',()=>{
  for(let seed=1;seed<=500;seed++){
    const s=escena();let rng=seed,elapsed=0;const start=s.v.dades.valentia,vida=s.v.vida;
    assert.equal(s.g.iniciar(s.a,s.v,10),true);
    while(elapsed<INSTANT_BU+.01){
      rng=(Math.imul(rng,1664525)+1013904223)>>>0;
      const dt=Math.min(.01+(rng%150)/1000,INSTANT_BU+.01-elapsed);
      if(rng%4===0){const v=s.v.dades.valentia,t=s.g.accions.get(s.a.id)?.t,n=s.ev.length;s.c.estat.temps.pausat=true;s.g.tick(2);assert.equal(s.v.dades.valentia,v);assert.equal(s.g.accions.get(s.a.id)?.t,t);assert.equal(s.ev.length,n);s.c.estat.temps.pausat=false}
      s.g.tick(dt);elapsed+=dt;
    }
    assert.equal(s.v.dades.valentia,start-10,`seed ${seed}`);
    assert.equal(s.v.vida,vida);assert.equal(s.ev.filter(e=>e.ev===EV.FX&&e.tipus==='bu').length,1);
    assert.equal(s.ev.filter(e=>e.ev===EV.SO&&e.nom==='esglai').length,1);
    assert.equal(s.ev.filter(e=>e.ev===EV.ENTITAT_FERIDA).length,0);
    s.g.tick(2);assert.equal(s.ev.filter(e=>e.ev===EV.FX&&e.tipus==='bu').length,1);
  }
});
test('dos atacants simultanis sobre valentia 1: un sac, una fugida i un únic BU efectiu',()=>{
  const s=escena();const other=s.c.entitats.crear(MONSTRE.BUBOTA,{x:21,z:21.5,vida:100,vidaMax:100,dades:{}});s.v.dades.valentia=1;const vida=s.v.vida;
  const total=()=>s.c.entitats.perTipus(ITEM.CARAMELS).reduce((n,e)=>n+(e.dades.quantitat??0),0);const pre=total();
  assert.equal(s.g.iniciar(s.a,s.v,10),true);assert.equal(s.g.iniciar(other,s.v,10),true);s.g.tick(INSTANT_BU+.001);
  assert.equal(s.v.dades.valentia,0);assert.equal(s.v.dades.fugint,true);assert.equal(s.v.vida,vida);assert.equal(total()-pre,40);
  assert.equal(s.ev.filter(e=>e.ev===EV.FX&&e.tipus==='bu').length,1);assert.equal(s.ev.filter(e=>e.ev===EV.ENTITAT_FERIDA).length,0);
  s.g.tick(2);assert.equal(total()-pre,40);
});
