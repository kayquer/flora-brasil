import {profile,tree,community,species} from './perfil.js'
import * as F from './formas.js'

// Contrato do módulo de bioma (ver src/brasil/LEIA-ME.md):
// profiles: id -> perfil (perfil.js); taxa: id -> nome científico;
// shapes: id -> (b,rng,h,variant,compact)=>void (construtor realista);
// communities: id -> community(...) para createBiome.
//
// Caatinga: na seca ('winter') as caducifólias (jurema-preta, umbuzeiro)
// ficam só nos galhos cinza e o resto (juazeiro, cactos, macambira) segue
// verde ou avermelhado. As caducifólias usam evergreen:false: o motor recolhe
// as folhas (órgão 1) e as flores no 'winter' e mantém tronco e galhos.

const tau=Math.PI*2
const caducifolia={evergreen:false}

export const profiles={
  mandacaru:tree('caatinga','Mandacaru','caatinga',4.2,3.4,0x4d8064,0x5f7f5c,{blooms:true}),
  carnauba:tree('caatinga','Carnaúba','varzea',9,5.5,0x7a9a8a,0x8f9a7c),
  xiqueXique:profile('caatinga','Xique-xique','caatinga',1.4,2.2,.9,.04,5,12,0x82a08e,0x8f9c80,true,
    {evergreen:true,woody:false}),
  coroaDeFrade:profile('caatinga','Coroa-de-frade','caatinga',.36,1.1,.3,.02,3,8,0x6e9070,0x7d8e66,true,
    {evergreen:true}),
  macambira:profile('caatinga','Macambira','caatinga',.85,1.8,.8,.12,4,10,0x6c8a40,0xa4563a,false,
    {evergreen:true}),
  juremaPreta:tree('caatinga','Jurema-preta','caatinga',4.6,4.2,0x7f9c4c,0xb3a46c,{blooms:true,...caducifolia}),
  umbuzeiro:tree('caatinga','Umbuzeiro','caatinga',5,9,0x6f9a48,0xa8a067,{...caducifolia}),
  juazeiro:tree('caatinga','Juazeiro','caatinga',7,7,0x3f8a30,0x4d8a34)
}

export const taxa={
  mandacaru:species('Cereus jamacaru'),
  carnauba:species('Copernicia prunifera'),
  xiqueXique:species('Pilosocereus gounellei'),
  coroaDeFrade:species('Melocactus zehntneri'),
  macambira:species('Bromelia laciniosa'),
  juremaPreta:species('Mimosa tenuiflora'),
  umbuzeiro:species('Spondias tuberosa'),
  juazeiro:species('Sarcomphalus joazeiro')
}

// ---------------------------------------------------------------- helpers

// Referenciais transportados ao longo do caminho, iguais aos de F.tube:
// permitem achar a crista de cada costela para pôr as aréolas.
function frames(h,path){
  const x=h.vec(1,0,0),out=[]
  for(let j=0;j<path.length;j++){
    const dir=path[Math.min(j+1,path.length-1)].clone().sub(path[Math.max(0,j-1)]).normalize()
    if(Math.abs(x.dot(dir))>.98)x.set(0,0,1)
    x.addScaledVector(dir,-x.dot(dir)).normalize()
    const y=h.vec().crossVectors(dir,x)
    out.push({p:path[j],dir,x:x.clone(),y})
  }
  return out
}

// Coluna de cacto em caminho livre, com costelas e aréolas espinhosas nas
// cristas. `r(t)` dá o raio ao longo do caminho.
function costelada(b,h,rng,path,{r,ribs,depth=.25,mat,spines=null,spineLen=.04,perAreole=2,every=1,level=0,
  spineLevel=2,birth=-.2,wool=null}){
  const rib=(t,a)=>r(t)*(1-depth+depth*Math.abs(Math.cos(a*ribs/2)))
  F.tube(b,h,path,rib,ribs*2,mat,level,birth,{shade:(t,a)=>.82+.18*Math.abs(Math.cos(a*ribs/2))})
  if(!spines)return
  const fr=frames(h,path)
  for(let j=1;j<fr.length;j+=every){
    const {p,dir,x,y}=fr[j],t=j/(fr.length-1)
    for(let k=0;k<ribs;k++){
      const a=k*tau/ribs+(j%2)*.0
      const n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a))
      const q=p.clone().addScaledVector(n,r(t)*1.0)
      if(wool)b.thread(q.clone().addScaledVector(dir,-.006),q.clone().addScaledVector(dir,.006).addScaledVector(n,.004),
        .012,Math.atan2(n.z,n.x)+Math.PI/2,wool,spineLevel,birth)
      for(let s=0;s<perAreole;s++){
        const spread=(s-(perAreole-1)/2)*.7
        const side=h.vec().crossVectors(dir,n).normalize()
        const d=n.clone().addScaledVector(side,spread).addScaledVector(dir,.25+.3*rng()).normalize()
        b.thread(q,q.clone().addScaledVector(d,spineLen*(.7+.6*rng())),.006,Math.atan2(d.z,d.x)+Math.PI/2,spines,spineLevel,birth)
      }
    }
  }
}

// Caminho em três trechos: sai quase deitado, faz o cotovelo e sobe.
function cotovelo(h,base,az,{run,rise,lift=.04,droop=0,steps=3}){
  const d=h.direction(az),pts=[base.clone()]
  for(let i=1;i<=steps;i++){
    const t=i/steps
    pts.push(h.vec(base.x+d.x*run*t*.8,base.y+lift*t-droop*Math.sin(t*Math.PI),base.z+d.z*run*t*.8))
  }
  const c=pts[pts.length-1]
  for(let i=1;i<=3;i++){
    const a=i/3*Math.PI/2,rad=.12+run*.3
    pts.push(h.vec(c.x+d.x*rad*Math.sin(a),c.y+rad*(1-Math.cos(a)),c.z+d.z*rad*Math.sin(a)))
  }
  const e=pts[pts.length-1]
  for(let i=1;i<=steps+1;i++)pts.push(h.vec(e.x+d.x*.035*i,e.y+rise*i/(steps+1),e.z+d.z*.035*i))
  return pts
}

// Folha em leque da carnaúba (geometria pura, usada também pelo low poly):
// pecíolo longo e limbo palmado plissado, inteiro até `split` do raio e
// dividido em segmentos pendentes daí para fora.
export function lequeCarnauba(vec,rng,base,az,tilt,{petiole,radius,segs=16,span=4.4,split=.5,droop=.35,pleat=.07}){
  const D0=vec(Math.cos(az)*Math.sin(tilt),Math.cos(tilt),Math.sin(az)*Math.sin(tilt))
  const stalk=[base.clone()]
  for(let i=1;i<=4;i++){
    const t=i/4
    const d=D0.clone().add(vec(0,-.35*t*t*Math.sin(tilt),0)).normalize()
    stalk.push(stalk[i-1].clone().addScaledVector(d,petiole/4))
  }
  const c=stalk[4],D=c.clone().sub(stalk[3]).normalize()
  const S=vec(-Math.sin(az),0,Math.cos(az))
  const N=vec().crossVectors(S,D).normalize()
  if(N.y<0)N.multiplyScalar(-1)
  const at=(s,r,lift)=>{
    const dir=D.clone().multiplyScalar(Math.cos(s)).addScaledVector(S,Math.sin(s))
    const k=r/radius
    return c.clone().addScaledVector(dir,r).addScaledVector(N,lift+.18*radius*k*k*(1-Math.cos(s)))
      .add(vec(0,-droop*radius*k*k*k,0))
  }
  // Anel plissado: cristas (par) e vales (ímpar).
  const n=segs*2,ring=[],tips=[]
  for(let i=0;i<=n;i++){
    const s=(i/n-.5)*span
    ring.push(at(s,radius*split,(i%2?-1:1)*pleat*radius))
  }
  for(let k=0;k<segs;k++){
    const s=((2*k+1)/n-.5)*span
    tips.push(at(s+(rng()-.5)*.08,radius*(.92+.16*rng()),0).add(vec(0,-droop*radius*.35*rng(),0)))
  }
  return {stalk,center:c,normal:N,ring,tips}
}

// Folíolos pareados ao longo de uma raque (folha composta miúda).
function pinada(b,h,rng,base,az,tilt,{length,pairs,leaflet,width,mat,rachis,level,birth=.05}){
  const path=F.curve(h,base,az,tilt,length,3,.4,rng)
  b.stalk(path,path.map(()=>.004),rachis??mat,level,3,birth,path[0])
  for(let i=1;i<=pairs;i++){
    const t=i/(pairs+.5),p=F.along(path,t),d=F.tangent(path,t),a=Math.atan2(d.z,d.x)
    for(const s of [-1,1])b.blade(p,a+s*1.15,leaflet,-leaflet*.15,0,width,mat,level,2,birth)
  }
  b.blade(path[path.length-1],Math.atan2(F.tangent(path,1).z,F.tangent(path,1).x),leaflet*1.1,0,0,width,mat,level,2,birth)
  return path
}

// Massa de folha para o nível longe: tufo de lâminas largas em todas as
// direções, que lê como volume de copa.
// Com `normal`, as lâminas abrem para fora da copa em todas as direções
// (copa fechada); sem ele, abrem quase na horizontal (tufo ralo).
function tufo(b,h,rng,center,{size,count=7,mat,level=0,birth=.05,flat=.35,normal=null,width=.6}){
  for(let i=0;i<count;i++){
    let az=i*tau/count+rng()*.7,span=size*(.75+.5*rng()),rise=(rng()-.35)*size*flat
    if(normal){
      const u=rng()*2-1,a=rng()*tau,s=Math.sqrt(1-u*u)
      const d=h.vec(Math.cos(a)*s,u,Math.sin(a)*s).addScaledVector(normal,.9).normalize()
      const l=size*(.7+.5*rng())
      az=Math.atan2(d.z,d.x);span=Math.hypot(d.x,d.z)*l+.02;rise=d.y*l
    }
    b.blade(center,az,span,rise,size*.1,size*width*(.8+.4*rng()),mat,level,2,birth+rng()*.08,true,.2)
  }
}

// Ponto de Fibonacci i/n na esfera unitária (y de cima para baixo).
function fib(h,i,n,yMin=-1){
  const y=1-(1-yMin)*(i+.5)/n,r=Math.sqrt(Math.max(0,1-y*y)),a=i*2.39996
  return h.vec(Math.cos(a)*r,y,Math.sin(a)*r)
}

// ---------------------------------------------------------------- formas

export const shapes={
  // Tronco lenhoso curto, coluna central com 5 a 6 costelas e braços que
  // saem quase na horizontal e sobem em candelabro. Flor branca grande no
  // alto dos braços e fruto vermelho-magenta.
  mandacaru(b,rng,h,variant,compact){
    const bark=h.paint(0x7b705e,0x7f7464,.02,0)
    const green=h.paint(0x4d8064,0x5f7f5c,.04,0)
    const spine=h.paint(0xe2d7ae,0xd8c99c,.1,5)
    const flower=h.paint(0xf6f3e6,0xf6f0dc,.3,3)
    const fruit=h.paint(0xc02a68,0xc62a5e,.12,4)
    const height=[4.2,3.5,4.9][variant],ribs=[5,6,6][variant]
    const base=height*.13
    F.trunk(b,h,rng,{height:base,radius:.2,top:.16,mat:bark,sides:8,segments:2,wobble:.03,flare:.15})
    const main=F.cactusColumn(b,h,rng,h.vec(0,base*.85,0),{height:height-base,radius:.15,ribs,ribDepth:.3,
      mat:green,spines:compact?null:spine})
    const arms=compact?2:[3,4,5][variant]
    for(let i=0;i<arms;i++){
      const t=.04+.5*i/arms+rng()*.08,p=F.along(main,t)
      const az=i*2.39996+variant
      const len=(height-base)*(.5+.3*rng())*(1-t*.55)
      const arm=F.cactusColumn(b,h,rng,p,{height:len,radius:.125,ribs,ribDepth:.3,mat:green,azimuth:az,
        tilt:1.4,segments:8,spines:compact?null:spine})
      const tip=arm[arm.length-1]
      if(!compact&&rng()<.7){
        // Flor em funil: tubo verde curto e pétalas brancas abertas.
        const fb=F.along(arm,.93).add(h.direction(az+1.4).multiplyScalar(.1))
        const fu=fb.clone().add(h.vec(0,.16,0))
        b.stalk([fb,fu],[.025,.04],green,1,5,.45)
        for(let k=0;k<6;k++){
          const d=h.direction(k*tau/6).add(h.vec(0,.9,0)).normalize()
          b.petal(fu,d,h.vec(0,1,0),.09,flower,1,.5)
        }
      }
      if(!compact)for(let k=0;k<2;k++)if(rng()<.55)
        F.berry(b,h,F.along(arm,.7+.12*k).add(h.direction(az+2+k*2.5).multiplyScalar(.15)),.05,fruit,1,.65,1.35)
      if(compact)continue
      // Broto novo no topo do braço.
      if(rng()<.3)b.petal(tip.clone().add(h.vec(0,.02,0)),h.vec(0,1,0),h.direction(az),.07,flower,2,.55)
    }
  },

  // Palmeira de leque: estipe reto e cinzento com as bases das folhas
  // velhas na parte baixa, coroa densa e arredondada de leques grandes de
  // pecíolo longo, alguns secos pendurados por baixo.
  carnauba(b,rng,h,variant,compact){
    const bark=h.paint(0x8a8272,0x8a8272,.02,0)
    const stub=h.paint(0x6e6152,0x6e6152,.02,0)
    const leaf=h.paint(0x7a9a8a,0x8f9a7c,.18,1)
    const stalk=h.paint(0x8a9466,0x9a9462,.06,0)
    const dry=h.paint(0x9c8458,0x8c7448,.2,6)
    const height=[8.6,7.2,10.2][variant],radius=.17
    const path=F.trunk(b,h,rng,{height,radius,top:radius*.82,lean:.025+.025*variant,mat:bark,sides:8,segments:8,
      wobble:.012,flare:.25})
    // Bases das folhas antigas em espiral no terço de baixo do estipe.
    const stubs=compact?14:42
    for(let i=0;i<stubs;i++){
      const t=.03+.32*i/stubs,p=F.along(path,t),az=i*2.39996
      const d=h.direction(az),q=p.clone().add(h.vec(d.x*radius*.85,0,d.z*radius*.85))
      const e=q.clone().add(h.vec(d.x*.13,.09,d.z*.13))
      b.stalk([q,e],[.045,.008],stub,i%3?1:0,3,-.2,q)
    }
    const top=path[path.length-1]
    const crown=compact?16:[30,26,34][variant]
    const segs=compact?10:16
    const mats=[leaf]
    for(let i=0;i<crown;i++){
      const az=i*2.39996+rng()*.25
      const tilt=.15+2.05*Math.pow(i/(crown-1),.85)+(rng()-.5)*.15
      const old=tilt>1.6
      const g=lequeCarnauba(h.vec,rng,top.clone().add(h.vec(0,.05,0)),az,tilt,{petiole:1.05+.35*rng()-(old?.15:0),
        radius:.95+.15*rng(),segs})
      const level=i%4===3?1:0
      emitLeque(b,h,g,mats[0],stalk,level,-.2)
    }
    // Folhas secas penduradas sob a coroa.
    const dead=compact?2:3+variant
    for(let i=0;i<dead;i++){
      const az=rng()*tau
      const g=lequeCarnauba(h.vec,rng,top.clone().add(h.vec(0,-.1,0)),az,2.75+rng()*.25,{petiole:.9,radius:.7,
        segs:compact?7:10,droop:.2,span:2.2})
      emitLeque(b,h,g,dry,dry,i%2,-.2)
    }
  },

  // Cacto baixo de ramos que saem quase deitados do pé e sobem curvados,
  // verde-acinzentado e coberto de espinhos amarelados.
  xiqueXique(b,rng,h,variant,compact){
    const green=h.paint(0x9ab8a4,0xa0ac8e,.05,0)
    const spine=h.paint(0xe9cf6c,0xdcbc5e,.1,5)
    const wool=h.paint(0xd8d2c0,0xd8d2c0,.1,5)
    const flower=h.paint(0xf2efe2,0xf0ead6,.3,3)
    const fruit=h.paint(0x8e2f5c,0x9a2b55,.12,4)
    const n=compact?[4,3,5][variant]:[7,5,9][variant]
    const r=t=>.05*(1-.25*t*t)
    for(let i=0;i<n;i++){
      const az=i*tau/n+rng()*.5
      const run=.35+.5*rng(),rise=(.55+.6*rng())*[1,.85,1.1][variant]
      const base=h.vec(Math.cos(az)*.06,.05,Math.sin(az)*.06)
      const path=cotovelo(h,base,az,{run,rise,lift:.03+.08*rng(),droop:.04})
      costelada(b,h,rng,path,{r,ribs:10,depth:.2,mat:green,spines:compact?null:spine,spineLen:.05,perAreole:3,
        wool:compact?null:wool,level:0,spineLevel:1})
      const tip=path[path.length-1]
      // Ramo secundário que nasce do cotovelo de alguns ramos.
      if(!compact&&rng()<.4){
        const sb=F.along(path,.55),az2=az+(rng()<.5?.8:-.8)
        const p2=cotovelo(h,sb,az2,{run:.25,rise:rise*.6,lift:.02,steps:2})
        costelada(b,h,rng,p2,{r:t=>.042*(1-.25*t*t),ribs:9,depth:.2,mat:green,spines:spine,spineLen:.03,level:1})
      }
      if(compact)continue
      if(rng()<.35)for(let k=0;k<5;k++)b.petal(tip.clone().add(h.vec(.04,-.02,0)),
        h.direction(k*tau/5).add(h.vec(0,.6,0)).normalize(),h.vec(0,1,0),.04,flower,1,.5)
      else if(rng()<.4)F.berry(b,h,tip.clone().add(h.vec(.05,-.08,.02)),.032,fruit,1,.65,.8)
    }
    // Toco central baixo de onde saem os ramos.
    costelada(b,h,rng,[h.vec(0,0,0),h.vec(0,.12,0),h.vec(0,.2,0)],{r:()=>.08,ribs:10,depth:.2,mat:green,level:0})
  },

  // Globo baixo com costelas fundas e espinhos fortes, e no alto o cefálio:
  // cilindro de lã branca e cerdas vermelhas de onde saem frutinhos rosa.
  coroaDeFrade(b,rng,h,variant,compact){
    const green=h.paint(0x7a9c80,0x869a70,.04,0)
    const spine=h.paint(0x9a5a44,0xa08068,.1,5)
    const ceph=h.paint(0xc8455a,0xb44a52,.1,2)
    const wool=h.paint(0xe8ddd0,0xe0d4c4,.1,2)
    const fruit=h.paint(0xe0508a,0xd84a80,.1,4)
    const flower=h.paint(0xe86aa0,0xe06a98,.3,3)
    const R=[.14,.12,.16][variant],H=[.24,.2,.27][variant]
    const ribs=[11,12,10][variant]
    const path=[]
    for(let j=0;j<=8;j++)path.push(h.vec(0,H*j/8,0))
    const r=t=>R*Math.pow(Math.sin(Math.PI*(.16+.66*t)),.55)
    costelada(b,h,rng,path,{r,ribs,depth:.38,mat:green,spines:compact?null:spine,spineLen:.035,perAreole:3,
      every:2,spineLevel:1})
    // Cefálio: cilindro com a base de lã e as cerdas vermelhas por cima.
    const ch=[.1,.05,.16][variant],cr=R*.55
    const c0=h.vec(0,H*.94,0),c1=h.vec(0,H*.94+ch,0)
    const cp=[c0,c0.clone().lerp(c1,.5),c1]
    b.stalk([c0.clone().add(h.vec(0,-.01,0)),c0.clone().add(h.vec(0,.03,0))],[cr*1.12,cr*1.05],wool,0,12,-.2)
    F.tube(b,h,cp,(t,a)=>cr*(1-.12*t*t)*(1+.05*Math.cos(a*9)),12,ceph,0,-.2,
      {shade:(t,a)=>.85+.15*Math.cos(a*9)})
    if(compact)return
    // Cerdas e frutinhos.
    for(let i=0;i<40;i++){
      const a=rng()*tau,t=rng(),d=h.direction(a)
      const q=c0.clone().lerp(c1,t).add(h.vec(d.x*cr,0,d.z*cr))
      b.thread(q,q.clone().add(h.vec(d.x*.015,.01,d.z*.015)),.004,a+Math.PI/2,ceph,2,-.2)
    }
    const fruits=[4,2,6][variant]
    for(let i=0;i<fruits;i++){
      const a=rng()*tau,d=h.direction(a),q=c1.clone().add(h.vec(d.x*cr*.5,.01,d.z*cr*.5))
      b.stalk([q,q.clone().add(h.vec(d.x*.01,.035,d.z*.01))],[.008,.006],fruit,1,5,.6)
    }
    if(variant!==1)for(let k=0;k<5;k++)b.petal(c1.clone().add(h.vec(.015,.005,0)),
      h.direction(k*tau/5).add(h.vec(0,1.2,0)).normalize(),h.vec(0,1,0),.018,flower,2,.5)
  },

  // Touceira de rosetas de folhas longas, rígidas e recurvadas, com dentes
  // curvos na margem; verde nas chuvas, avermelhada na seca.
  macambira(b,rng,h,variant,compact){
    const leaf=h.paint(0x7a9440,0xa4563a,.2,1)
    const inner=h.paint(0x8aa04a,0xb0603e,.2,1)
    const old=h.paint(0x9a6a3c,0xa0503a,.2,1)
    const tooth=h.paint(0xd8c890,0xc8a070,.1,5)
    const red=h.paint(0xd0303c,0xc0303a,.2,3)
    const n=compact?[2,1,3][variant]:[3,2,5][variant]
    for(let r=0;r<n;r++){
      const az0=r*2.39996+variant,off=r?.4+.25*rng():0
      const center=h.vec(Math.cos(az0)*off,0,Math.sin(az0)*off)
      const k=r?.75+.25*rng():1
      const count=compact?14:30
      for(let i=0;i<count;i++){
        const ring=i/count,az=i*2.39996+rng()*.3
        const len=(1.05-.35*ring)*k*(.85+.3*rng())
        const erect=.3+.65*ring
        const span=len*(1-erect*.5),rise=len*erect*.55-(1-erect)*len*.25
        const level=i%3===2?1:0
        const mat=ring>.7?inner:ring<.3&&rng()<.45?old:leaf
        b.blade(center,az,span,rise,len*.38,.075*k,mat,level,5,-.1+ring*.05,true,.15)
        if(compact||level)continue
        // Dentes na margem (perto): ganchos curtos ao longo da folha.
        const d=h.direction(az),side=h.across(d)
        for(let s=1;s<8;s++){
          const t=s/8,crown=Math.sin(t*Math.PI)
          const p=h.step(center,d,span*(t*.52+.48*t*t),rise*t+len*.38*crown)
          const w=.075*k*.5*(.19+.81*Math.sin((.16+t*.84)*Math.PI))*(1-.82*t**5)
          for(const sd of [-1,1]){
            const q=p.clone().addScaledVector(side,sd*w)
            b.thread(q,q.clone().addScaledVector(side,sd*.02).addScaledVector(d,-.012),.005,az,tooth,2,-.1)
          }
        }
      }
      // Na floração, o centro da roseta fica vermelho.
      if(variant===1&&r===0&&!compact)for(let i=0;i<9;i++)
        b.blade(center.clone().add(h.vec(0,.02,0)),i*tau/9,.14,.12,.02,.05,red,1,3,.4,true,.2)
    }
  },

  // Arvoreta multicaule de casca escura, copa rala e plumosa de folhas
  // bipinadas finíssimas e espigas de flores brancas. Perde a folha na seca.
  juremaPreta(b,rng,h,variant,compact){
    const bark=h.paint(0x3e3530,0x6a625a,.02,0)
    const foliage=h.paint(0x8fae58,0xb0aa70,.25,1)
    const fine=h.paint(0x82a44c,0xa8a468,.25,1)
    const flower=h.paint(0xf4f2e6,0xeeeadc,.3,3)
    const stems=compact?3:[4,3,5][variant]
    const H=[4.4,3.6,5.2][variant]
    const tips=[]
    for(let s=0;s<stems;s++){
      const az=s*tau/stems+rng()*.6+variant
      const tilt=.22+.3*rng()
      const len=H*(.62+.12*rng())
      const base=h.vec(Math.cos(az)*.05,0,Math.sin(az)*.05)
      const path=F.curve(h,base,az,tilt,len,5,.25,rng)
      b.stalk(path,path.map((_,j)=>.075*(1-.7*j/(path.length-1))),bark,0,5,-.2,path[0])
      tips.push(path[path.length-1])
      // Galhos finos que abrem em leque no alto do caule.
      const nb=compact?2:4
      for(let k=0;k<nb;k++){
        const p=F.along(path,.4+.15*k),az2=az+(k%2?1:-1)*(.5+.7*rng())
        const sub=F.branch(b,h,rng,p,az2,.8+.35*rng(),len*(.35+.15*rng()),.028,bark,k<2?0:1,.35)
        tips.push(sub[sub.length-1],F.along(sub,.55))
        if(compact)continue
        for(let m=0;m<2;m++){
          const q=F.along(sub,.45+.3*m)
          const tw=F.branch(b,h,rng,q,az2+(m?.8:-.8),1+rng()*.3,.5+.3*rng(),.012,bark,1,.3)
          tips.push(tw[tw.length-1])
        }
      }
    }
    for(const [i,tip] of tips.entries()){
      // Folhas plumosas: raque com muitos folíolos finos, em leque.
      const nl=compact?3:7
      for(let k=0;k<nl;k++){
        const az=rng()*tau
        const lvl=k<3?(i%3===2&&k===2?1:0):k<5?1:2
        pinada(b,h,rng,tip.clone().add(h.vec((rng()-.5)*.15,0,(rng()-.5)*.15)),az,1.05+.4*rng(),
          {length:.6,pairs:compact?6:9,leaflet:.15,width:.04,mat:k%2?fine:foliage,level:lvl})
      }
      if(compact)continue
      if(rng()<.55){
        // Espigas cilíndricas de flores brancas.
        for(let k=0;k<3;k++){
          const az=rng()*tau,d=h.direction(az),q=tip.clone().add(h.vec(d.x*.12,.04,d.z*.12))
          b.stalk([q,q.clone().add(h.vec(d.x*.04,.08,d.z*.04))],[.013,.009],flower,1,4,.5)
        }
      }
    }
  },

  // Árvore baixa de tronco curto, galhos grossos e tortuosos e copa larga
  // em guarda-chuva cuja borda quase toca o chão. Umbus verde-amarelados.
  umbuzeiro(b,rng,h,variant,compact){
    const bark=h.paint(0x8c877c,0xa8a49a,.02,0)
    const foliage=h.paint(0x6f9a48,0xa8a067,.18,1)
    const fine=h.paint(0x7aa44e,0xa09a60,.2,1)
    const fruit=h.paint(0xc8c850,0xd8c048,.15,4)
    const H=[5,4.3,5.8][variant],W=[5,4.4,5.8][variant]
    const tb=1+.2*variant,yc=2,V=H-.3-yc
    const trunk=F.trunk(b,h,rng,{height:tb,radius:.32,top:.26,mat:bark,sides:8,segments:3,wobble:.06,flare:.35})
    const top=trunk[trunk.length-1]
    // Copa: casca de elipsoide achatado (centro a 2 m, raio W) cortada
    // perto do chão, ou seja, guarda-chuva largo de borda pendente.
    const shellY=r=>yc+V*Math.sqrt(Math.max(0,1-(r/W)**2))
    const nb=compact?5:[7,6,8][variant]
    const limbs=[]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5,d=h.direction(az)
      const reach=W*(.6+.2*rng()),pts=[top.clone()]
      for(let j=1;j<=5;j++){
        const t=j/5,rr=reach*t
        const y=tb+(shellY(rr)-.6-tb)*Math.min(1,t*1.6)
        const wob=Math.sin(j*2.1+az*3)*.3*t
        pts.push(h.vec(d.x*rr-d.z*wob,y,d.z*rr+d.x*wob))
      }
      b.stalk(pts,pts.map((_,j)=>.17*(1-.8*j/5)),bark,0,5,-.2,pts[0])
      limbs.push(pts)
      // Ramagem tortuosa que aparece na seca, quando a copa cai.
      for(let k=0;k<(compact?1:3);k++){
        const p=F.along(pts,.5+.22*k)
        F.branch(b,h,rng,p,az+(k-1)*.8+(rng()-.5)*.3,.9+.4*rng(),reach*(.3+.1*rng()),.05,bark,k===2?1:0,.6)
      }
    }
    const count=compact?70:160
    for(let i=0;i<count;i++){
      const u=fib(h,i,count,-.34)
      const p=h.vec(u.x*W,yc+u.y*V,u.z*W)
      const nrm=h.vec(u.x/W,u.y/V,u.z/W).normalize()
      tufo(b,h,rng,p,{size:.85,count:compact?5:7,mat:i%2?foliage:fine,level:i%4===3?1:0,normal:nrm,width:.65})
      if(!compact&&i%2===0){
        const a=Math.atan2(u.z,u.x)
        const limb=limbs[Math.floor((a+Math.PI)/tau*limbs.length)%limbs.length]
        const from=F.along(limb,.5+.5*rng())
        b.stalk([from,from.clone().lerp(p,.8)],[.035,.01],bark,1,3,-.2)
      }
      if(compact)continue
      for(let k=0;k<2;k++){
        const q=p.clone().add(h.vec((rng()-.5)*.6,rng()*.2,(rng()-.5)*.6))
        pinada(b,h,rng,q,rng()*tau,1.2,{length:.2,pairs:3,leaflet:.06,width:.025,mat:fine,level:2})
      }
      if(u.y<.4&&rng()<.25)for(let k=0;k<3;k++)
        F.berry(b,h,p.clone().add(h.vec((rng()-.5)*.5,-.2-rng()*.2,(rng()-.5)*.5)),.03,fruit,1,.65)
    }
  },

  // Árvore sempre-verde de copa densa e arredondada, verde vivo mesmo na
  // seca, tronco curto que se divide em pernadas grossas; frutos amarelos.
  juazeiro(b,rng,h,variant,compact){
    const bark=h.paint(0x6e6556,0x6e6556,.02,0)
    const foliage=h.paint(0x3f8a30,0x4d8a34,.15,1)
    const shiny=h.paint(0x52a03a,0x58983a,.12,1)
    const fruit=h.paint(0xe8c43a,0xe0b030,.12,4)
    const H=[7,6,8.2][variant],R=[3,2.6,3.5][variant]
    const tb=1.4+.3*variant
    const trunk=F.trunk(b,h,rng,{height:tb,radius:.28,top:.22,mat:bark,sides:8,segments:3,wobble:.05,flare:.2})
    const top=trunk[trunk.length-1]
    const center=h.vec(0,H-R*.95,0)
    const limbs=[]
    const nl=compact?3:4
    for(let i=0;i<nl;i++){
      const az=i*tau/nl+rng()*.6
      limbs.push(F.branch(b,h,rng,top,az,.45+.25*rng(),(center.y-tb)*1.1+R*.3,.13,bark,0,.2))
    }
    // Copa: tufos na casca de um elipsoide, abrindo para fora, e um miolo.
    const count=compact?60:130
    for(let i=0;i<count;i++){
      const u=fib(h,i,count,-.55),shell=.86+.14*rng()
      const p=center.clone().add(h.vec(u.x*R*shell,u.y*R*.85*shell,u.z*R*shell))
      const level=i%4===3?1:0
      tufo(b,h,rng,p,{size:.75,count:compact?5:7,mat:i%2?foliage:shiny,level,normal:u,width:.55})
      if(!compact&&i%3===0){
        const limb=limbs[i%limbs.length],from=F.along(limb,.7+.3*rng())
        b.stalk([from,from.clone().lerp(p,.85)],[.04,.015],bark,1,3,-.2)
      }
      if(compact)continue
      // Folhas ovais reais por cima (perto).
      for(let k=0;k<3;k++)b.blade(p.clone().add(h.vec((rng()-.5)*.4,(rng()-.5)*.3,(rng()-.5)*.4)),rng()*tau,.07,.01,.01,.045,shiny,2,3,.05,true,.1)
      if(u.y<.3&&rng()<.25)for(let k=0;k<3;k++)F.berry(b,h,p.clone().add(h.vec((rng()-.5)*.4,-.1-rng()*.2,(rng()-.5)*.4)),.02,fruit,1,.65)
    }
    for(let k=0;k<(compact?5:12);k++){
      const u=fib(h,k,12)
      tufo(b,h,rng,center.clone().addScaledVector(u,R*.5),{size:1,count:6,mat:foliage,level:0,normal:u})
    }
  }
}

// Leque da carnaúba no construtor realista: pecíolo, miolo plissado e
// segmentos livres pendentes.
function emitLeque(b,h,g,mat,stalkMat,level,birth){
  const {stalk,center,normal,ring,tips}=g
  b.stalk(stalk,stalk.map((_,j)=>.03*(1-.5*j/(stalk.length-1))),stalkMat,level,3,birth,stalk[0])
  const c=b.point(center,normal,mat,0,0,.9,stalk[0],level,birth)
  const ids=ring.map((p,i)=>b.point(p,normal,mat,.5,i%2?-.5:.5,i%2?.85:1.05,stalk[0],level,birth))
  for(let i=0;i<ids.length-1;i++)b.triangle(c,ids[i],ids[i+1],level)
  for(let k=0;k<tips.length;k++){
    const vl=ids[2*k],cr=ids[2*k+1],vr=ids[2*k+2]
    const t=b.point(tips[k],normal,mat,1,0,1.1,stalk[0],level,birth)
    b.triangle(vl,cr,t,level);b.triangle(cr,vr,t,level)
  }
}

// Comunidades da caatinga para createBiome/createLowPolyField.
export const communities={
  // Caatinga arbustiva: jurema, cactos e macambira em solo raso e pedregoso.
  caatingaArbustiva:community(2.4,.18,.22,.55,.05,['juremaPreta','xiqueXique','macambira','coroaDeFrade','mandacaru']),
  // Caatinga arbórea: umbuzeiro e juazeiro com jurema e mandacaru.
  caatingaArborea:community(4.5,.26,.14,.7,.06,['umbuzeiro','juazeiro','juremaPreta','mandacaru','macambira']),
  // Carnaubal: carnaúba em várzea de rio, solo úmido e capim baixo.
  carnaubal:community(7,.62,.12,.75,.12,['carnauba'])
}
