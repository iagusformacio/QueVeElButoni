/** R19.2C · peça d'experimentació connectada al combat de la còpia local.
 * No està integrada al zip oficial. El comptador és de simulació i NO certifica sincronisme amb ART/MOTOR, que
 * avancen per temps de presentació. Cal acordar un pont abans d'integrar.
 */
import {EV, FASE, BANDOL, CATEGORIA, MONSTRE, HEROI, ANIM} from '../nucli/contracte.js';
import {DURADA_ESPANT} from '../art/criatures/espant.js';
import {reduirValentia} from './valentia.js';
export const INSTANT_BU = DURADA_ESPANT * .42;
export class EnsurtsR19 {
  constructor(ctx){this.ctx=ctx;this.accions=new Map();this.refredaments=new Map();this._idBU=0;}
  present(e){return !!e && this.ctx.entitats.get(e.id)===e;}
  atacantValid(e){return this.present(e) && e.categoria===CATEGORIA.MONSTRE && e.bandol===BANDOL.MONSTRES && e.vida>0 && !e.enMa && !e.dades?.estabornit && !e.dades?.vaga && !e.dades?.fugidaPapa && !e.dades?.dormint && !(e.dades?.atordit>0) && !(e.dades?.atorditFins>this.ctx.estat.temps.sim) && !(e.dades?.feritFins>this.ctx.estat.temps.sim);}
  victimaValida(e){
    if (!this.present(e) || e.vida<=0 || e.enMa || e.dades?.estabornit || e.dades?.derrotat || e.dades?.fugint || e.dades?.alRaco || e.dades?.portatPer) return false;
    if (e.categoria===CATEGORIA.HEROI && e.bandol===BANDOL.HEROIS) return true;
    const b16=this.ctx.serveis.obtenir('joc.b16');
    return !!b16?.actiu && e.tipus==='tombatossals' && b16.potImpactar(e)
      && b16.actorsNivell.includes(e) && e.dades?.estat==='dret';
  }
  enAbast(a,v,r){const dist=Math.hypot(a.x-v.x,a.z-v.z);return Number.isFinite(dist) && dist<=r;}
  iniciar(a,v,potencia,{abast=1.55,refredament=.5,especial=null}={}){
    const {ctx}=this;
    if(ctx.estat.nivell.fase!==FASE.JOC || ctx.estat.temps.pausat || !this.atacantValid(a) || !this.victimaValida(v)
      || !Number.isFinite(potencia) || potencia<=0 || !Number.isFinite(abast) || abast<=0
      || !this.enAbast(a,v,abast) || this.accions.has(a.id) || this.refredaments.has(a.id)
      || typeof ctx.serveis.obtenir('joc.herois')?.fugirPerPor !== 'function')return false;
    // El Butoni només espanta la Bruixeta sense parar la faena ni canviar animació.
    if(a.tipus===MONSTRE.BUTONI){
      const gegantBU = v.tipus==='tombatossals' && this.ctx.serveis.obtenir('joc.b16')?.actiu;
      if((v.tipus!==HEROI.BRUIXETA && !gegantBU) || abast>1.55)return false;
      const r=this.aplicar(a,v,potencia);
      if(!r)return false;
      this.refredaments.set(a.id,Math.max(.1,refredament));
      return true;
    }
    a.rot=Math.atan2(v.x-a.x,v.z-a.z);
    a.anim=ANIM.ATACAR;
    this.accions.set(a.id,{a,v,potencia,abast,t:0,aplicat:false,refredament:Math.max(.1,refredament),especial});
    return true;
  }
  aplicar(a,v,potencia,{emetre=true}={}){
    const {ctx}=this;
    if(!this.atacantValid(a)||!this.victimaValida(v))return null;
    if(v.tipus==='tombatossals' && v.categoria===CATEGORIA.DECORAT){
      const id=`bu:${a.id}:${v.id}:${++this._idBU}`;
      const r=ctx.serveis.obtenir('joc.tombatossals')?.aplicarImpacte(v,{id,potencia,deCriatura:true}) ?? null;
      if(r?.aplicat && emetre){ctx.bus.emit(EV.SO,{nom:'esglai',x:a.x,z:a.z});ctx.bus.emit(EV.FX,{tipus:'esglai',x:v.x,y:.7,z:v.z});}
      return r;
    }
    const r=reduirValentia(v,ctx.dades.equilibri,potencia,a.tipus);
    if(!r||r.quantitat<=0)return null;
    // El progrés de l'atacant es conserva, sense que cap invasor perda vida.
    const xp=ctx.dades.equilibri.experiencia?.combatXpPerDany ?? .5;
    ctx.serveis.obtenir('joc.experiencia')?.afegir(a, r.quantitat*xp);
    if(emetre){
      ctx.bus.emit(EV.SO,{nom:'esglai',x:a.x,z:a.z});
      ctx.bus.emit(EV.FX,{tipus:'bu',x:a.x,y:.7,z:a.z});
    }
    if(r.nouZero)ctx.serveis.obtenir('joc.herois').fugirPerPor(v);
    return r;
  }
  tick(dt){
    const {ctx}=this;
    if(ctx.estat.nivell.fase!==FASE.JOC || ctx.estat.temps.pausat || !Number.isFinite(dt) || dt<=0)return;
    for(const [id,t] of this.refredaments){if(t<=dt)this.refredaments.delete(id);else this.refredaments.set(id,t-dt)}
    for(const [id,s] of this.accions){
      const atacantValid=this.atacantValid(s.a);
      if(!atacantValid||(!s.aplicat&&(!this.victimaValida(s.v)||!this.enAbast(s.a,s.v,s.abast)))){
        this.accions.delete(id);
        // Si només ha fallat el blanc, netegem la nostra animació pendent;
        // mai no trepitgem un estat/animació imposat per una altra FSM.
        if(atacantValid && s.a.anim===ANIM.ATACAR)s.a.anim=ANIM.REPOS;
        continue;
      }
      s.t+=dt;s.a.anim=ANIM.ATACAR;
      if(!s.aplicat&&s.t>=INSTANT_BU){
        s.aplicat=true;
        const esp=s.especial;
        if(esp?.radi>0){
          const centre=esp.centre==='atacant'?s.a:s.v;
          const blancs=ctx.entitats.aprop(centre.x,centre.z,esp.radi,e=>this.victimaValida(e));
          let afectats=0;
          for(const v of blancs)if(this.aplicar(s.a,v,s.potencia,{emetre:false})?.quantitat>0)afectats++;
          if(afectats){
            esp.enImpacte?.();
            ctx.bus.emit(EV.SO,{nom:'esglai',x:s.a.x,z:s.a.z});
            ctx.bus.emit(EV.FX,{tipus:'bu',x:s.a.x,y:.7,z:s.a.z,especial:esp.nom});
            if(esp.visual)ctx.bus.emit(EV.FX,{tipus:esp.visual,x:centre.x,y:.7,z:centre.z});
          }
        }else {
          const r=this.aplicar(s.a,s.v,s.potencia);
          if(r?.quantitat>0){
            esp?.enImpacte?.();
            if(esp?.visual)ctx.bus.emit(EV.FX,{tipus:esp.visual,x:s.v.x,y:.7,z:s.v.z});
          }
        }
      }
      if(s.t>=DURADA_ESPANT){this.accions.delete(id);this.refredaments.set(id,s.refredament);if(s.a.anim===ANIM.ATACAR)s.a.anim=ANIM.REPOS;}
    }
  }
}
