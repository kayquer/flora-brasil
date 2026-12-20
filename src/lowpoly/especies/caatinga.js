import * as L from '../formas.js'
import {Vector3} from 'three'
import {lequeCarnauba} from '../../brasil/caatinga.js'

// id -> (lb,rng,{variant,growth,season,profile})=>void. Ver src/brasil/LEIA-ME.md.
// Na seca ('winter') a caatinga fica cinza: jurema-preta e umbuzeiro sem
// folha e com galhos cinza-claro; juazeiro e cactos seguem verdes e a
// macambira avermelha.
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const tau=Math.PI*2
const seca=s=>s==='winter'

// Prisma com costelas: anel alternando crista e vale. `r(t)` é o raio.
function costelado(lb,pts,r,ribs,color,{depth=.25,cap=true,crest=null}={}){
  const n=ribs*2
  const rings=pts.map((p,j)=>{
    const dir=pts[Math.min(j+1,pts.length-1)].clone().sub(pts[Math.max(0,j-1)]).normalize()
    const [x,y]=lb.frame(dir),t=j/(pts.length-1),R=r(t)
    return Array.from({length:n},(_,i)=>{
      const a=i*tau/n,k=i%2?1-depth:1
      return p.clone().addScaledVector(x,Math.cos(a)*R*k).addScaledVector(y,Math.sin(a)*R*k)
    })
  })
  for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
    const a=rings[j-1][i],b=rings[j-1][(i+1)%n],c=rings[j][(i+1)%n],d=rings[j][i]
    lb.quad(a,b,c,d,(crest&&i%2===0)?crest:color,.06)
  }
  if(cap){
    const top=pts[pts.length-1].clone().add(pts[pts.length-1].clone().sub(pts[pts.length-2]).normalize().multiplyScalar(r(1)*.3))
    const last=rings[rings.length-1]
    for(let i=0;i<n;i++)lb.tri(last[i],last[(i+1)%n],top,color,.06)
  }
  return rings
}

// Espinhos: farpas triangulares nas cristas de um caminho.
function farpas(lb,pts,r,ribs,color,{every=1,len=.04,alt=true}={}){
  for(let j=1;j<pts.length;j+=every){
    const dir=pts[Math.min(j+1,pts.length-1)].clone().sub(pts[j-1]).normalize()
    const [x,y]=lb.frame(dir),t=j/(pts.length-1)
    for(let k=0;k<ribs;k+=2){
      const a=(k+(alt?j%2:0))*tau/ribs
      const n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a))
      const q=pts[j].clone().addScaledVector(n,r(t))
      lb.tri(q.clone().addScaledVector(dir,-.012),q.clone().addScaledVector(dir,.012),
        q.clone().addScaledVector(n,len).addScaledVector(dir,len*.4),color,.1)
    }
  }
}

// Mesmo caminho em cotovelo da forma realista.
function cotovelo(base,az,{run,rise,lift=.04,droop=0,steps=1}){
  const d=vec(Math.cos(az),0,Math.sin(az)),pts=[base.clone()]
  for(let i=1;i<=steps;i++){
    const t=i/steps
    pts.push(vec(base.x+d.x*run*t*.8,base.y+lift*t-droop*Math.sin(t*Math.PI),base.z+d.z*run*t*.8))
  }
  const c=pts[pts.length-1],rad=.12+run*.3
  for(let i=1;i<=2;i++){
    const a=i/2*Math.PI/2
    pts.push(vec(c.x+d.x*rad*Math.sin(a),c.y+rad*(1-Math.cos(a)),c.z+d.z*rad*Math.sin(a)))
  }
  const e=pts[pts.length-1]
  for(let i=1;i<=2;i++)pts.push(vec(e.x+d.x*.035*i,e.y+rise*i/2,e.z+d.z*.035*i))
  return pts
}

// Leque da carnaúba em faces chapadas.
function leque(lb,g,color,stalk){
  lb.prism(g.stalk,g.stalk.map((_,j)=>.035*(1-.5*j/4)),3,stalk,{cap:false})
  const {center,ring,tips}=g
  for(let i=0;i<ring.length-1;i++)lb.tri(center,ring[i],ring[i+1],color,.1)
  for(let k=0;k<tips.length;k++){
    lb.tri(ring[2*k],ring[2*k+1],tips[k],color,.12)
    lb.tri(ring[2*k+1],ring[2*k+2],tips[k],color,.12)
  }
}

// Galhos tortuosos que se ramificam: devolve as pontas.
function ramos(lb,rng,base,az,tilt,len,radius,color,depth,{bend=.3,fan=.7,kids=2}={}){
  const pts=L.path(base,az,tilt,len,3,bend,rng)
  lb.prism(pts,pts.map((_,j)=>radius*(1-.55*j/3)),5,color,{cap:true,jitter:.06})
  if(!depth)return [pts[3]]
  const tips=[]
  for(let k=0;k<kids;k++){
    const p=L.at(pts,.55+.4*k/kids)
    tips.push(...ramos(lb,rng,p,az+(k%2?fan:-fan)+(rng()-.5)*.4,tilt+.2,len*.55,radius*.5,color,depth-1,{bend,fan,kids}))
  }
  tips.push(pts[3])
  return tips
}

// Folha de bromélia em arco: sobe, faz a curva e pende, em calha (V) que
// afina até a ponta. `erect` 0 = deitada, 1 = de pé.
function folhaArco(lb,base,az,len,width,erect,color,tipColor){
  const d=vec(Math.cos(az),0,Math.sin(az)),side=vec(-d.z,0,d.x)
  const a0=.15+(1-erect)*.85,a1=a0+.9+.6*(1-erect)
  const pts=[base.clone()]
  for(let j=1;j<=4;j++){
    const a=a0+(a1-a0)*(j/4)**1.5
    pts.push(pts[j-1].clone().addScaledVector(d,Math.sin(a)*len/4).add(vec(0,Math.cos(a)*len/4,0)))
  }
  for(let j=0;j<4;j++){
    const w0=width*.5*(1-j/4)**.6,w1=width*.5*(1-(j+1)/4)**.6
    const c=j<2?color:tipColor
    const p0=pts[j],p1=pts[j+1]
    const l0=p0.clone().addScaledVector(side,-w0).add(vec(0,w0*.5,0)),r0=p0.clone().addScaledVector(side,w0).add(vec(0,w0*.5,0))
    const l1=p1.clone().addScaledVector(side,-w1).add(vec(0,w1*.5,0)),r1=p1.clone().addScaledVector(side,w1).add(vec(0,w1*.5,0))
    if(j===3){lb.tri(l0,p0,p1,c,.1);lb.tri(p0,r0,p1,c,.1);continue}
    lb.quad(l0,p0,p1,l1,c,.1);lb.quad(p0,r0,r1,p1,c,.1)
  }
}

export const lowpoly={
  mandacaru(lb,rng,{variant,growth,season}){
    const height=[4.2,3.5,4.9][variant],base=height*.13,ribs=[5,6,6][variant]
    L.lowTrunk(lb,rng,{height:base,radius:.2,top:.16,sides:7,segments:1,color:0x7b705e,flare:.15})
    const green=seca(season)?0x5d7f5c:0x4d8064
    const r=t=>.15*(1-.18*t*t)
    const main=[0,1,2,3,4,5].map(j=>vec(0,base*.85+(height-base)*j/5,0))
    costelado(lb,main,r,ribs,green,{depth:.3})
    const arms=[3,4,5][variant]
    for(let i=0;i<arms;i++){
      const t=.04+.5*i/arms+rng()*.08,p=L.at(main,t),az=i*2.39996+variant
      const len=(height-base)*(.5+.3*rng())*(1-t*.55)
      // Braço: sai quase deitado e sobe paralelo ao tronco.
      const pts=[p.clone()]
      for(let j=1;j<=5;j++){
        const u=j/5,a=1.4*(1-Math.min(1,u*1.8))
        pts.push(pts[j-1].clone().addScaledVector(L.dir(az,a),len/5))
      }
      costelado(lb,pts,u=>.125*(1-.18*u*u),ribs,green,{depth:.3})
      const tip=pts[pts.length-1]
      if(growth>.8&&!seca(season)&&rng()<.6){
        const fb=L.at(pts,.93).add(vec(Math.cos(az+1.4)*.11,0,Math.sin(az+1.4)*.11))
        lb.cone(fb,fb.clone().add(vec(0,.14,0)),.03,4,green)
        for(let k=0;k<5;k++)lb.leaf(fb.clone().add(vec(0,.13,0)),L.dir(k*tau/5,.7),.1,.06,0xf6f3e6,{bend:-.1})
      }
      if(growth>.7)for(let k=0;k<2;k++)if(rng()<.5){
        const a=az+2+k*2.5
        lb.blob(L.at(pts,.7+.12*k).add(vec(Math.cos(a)*.15,0,Math.sin(a)*.15)),.05,0xc02a68,{squash:1.35,rough:.1})
      }
      if(rng()<.3)lb.blob(tip,.05,0xeae6d4,{squash:.5,rough:.1})
    }
  },

  carnauba(lb,rng,{variant,season}){
    const height=[8.6,7.2,10.2][variant],radius=.17
    const pts=L.lowTrunk(lb,rng,{height,radius,top:radius*.82,sides:7,segments:6,lean:.025+.025*variant,
      color:0x8a8272,wobble:.012,flare:.2})
    // Bases das folhas velhas no terço de baixo.
    for(let i=0;i<24;i++){
      const t=.03+.32*i/24,p=L.at(pts,t),az=i*2.39996,d=vec(Math.cos(az),0,Math.sin(az))
      const q=p.clone().addScaledVector(d,radius*.85)
      lb.cone(q,q.clone().addScaledVector(d,.13).add(vec(0,.09,0)),.05,3,0x6e6152)
    }
    const top=pts[pts.length-1].clone().add(vec(0,.05,0))
    const leaf=seca(season)?0x8a9a7e:0x7a9a8a,stalk=0x8a9466
    const crown=[24,20,26][variant]
    for(let i=0;i<crown;i++){
      const az=i*2.39996+rng()*.25
      const tilt=.15+2.05*Math.pow(i/(crown-1),.85)+(rng()-.5)*.15
      const g=lequeCarnauba(vec,rng,top,az,tilt,{petiole:1.05+.35*rng()-(tilt>1.6?.15:0),radius:.95+.15*rng(),segs:10})
      leque(lb,g,leaf,stalk)
    }
    for(let i=0;i<3+variant;i++){
      const g=lequeCarnauba(vec,rng,top.clone().add(vec(0,-.15,0)),rng()*tau,2.75+rng()*.25,{petiole:.9,radius:.7,segs:7,droop:.2,span:2.2})
      leque(lb,g,0x9c8458,0x8c7448)
    }
  },

  xiqueXique(lb,rng,{variant,growth,season}){
    const green=seca(season)?0x8d9c82:0x82a08e,crest=seca(season)?0x9aa58a:0x92ad98
    const spine=0xe9cf6c
    const n=[7,5,9][variant]
    const r=t=>.055*(1-.25*t*t)
    costelado(lb,[vec(0,0,0),vec(0,.2,0)],()=>.085,8,green,{depth:.2})
    for(let i=0;i<n;i++){
      const az=i*tau/n+rng()*.5
      const run=.35+.5*rng(),rise=(.55+.6*rng())*[1,.85,1.1][variant]
      const pts=cotovelo(vec(Math.cos(az)*.06,.05,Math.sin(az)*.06),az,{run,rise,lift:.03+.08*rng(),droop:.04})
      costelado(lb,pts,r,6,green,{depth:.22,crest})
      farpas(lb,pts,r,6,spine,{len:.045})
      const tip=pts[pts.length-1]
      if(growth>.8&&rng()<.3)lb.blob(tip.clone().add(vec(.04,-.03,0)),.04,0xf2efe2,{squash:.6,rough:.1})
      else if(growth>.8&&rng()<.3)lb.blob(tip.clone().add(vec(.05,-.08,.02)),.035,0x8e2f5c,{rough:.1})
    }
  },

  coroaDeFrade(lb,rng,{variant,growth,season}){
    const green=seca(season)?0x7d8e66:0x6e9070
    const R=[.14,.12,.16][variant],H=[.24,.2,.27][variant],ribs=[11,12,10][variant]
    const pts=[0,1,2,3,4].map(j=>vec(0,H*j/4,0))
    const r=t=>R*Math.pow(Math.sin(Math.PI*(.16+.66*t)),.55)
    costelado(lb,pts,r,ribs,green,{depth:.38})
    farpas(lb,pts,r,ribs*2,0x9a5a44,{len:.03,alt:false})
    const ch=[.1,.05,.16][variant],cr=R*.55
    const c0=vec(0,H*.94,0),c1=vec(0,H*.94+ch,0)
    lb.prism([c0.clone().add(vec(0,-.01,0)),c0.clone().add(vec(0,.03,0))],[cr*1.12,cr*1.05],10,0xe8ddd0,{cap:false})
    lb.prism([c0,c1],[cr,cr*.9],10,0xc8455a,{cap:true,jitter:.12})
    if(growth>.7)for(let i=0;i<[4,2,6][variant];i++){
      const a=rng()*tau,q=c1.clone().add(vec(Math.cos(a)*cr*.5,.01,Math.sin(a)*cr*.5))
      lb.cone(q,q.clone().add(vec(0,.04,0)),.01,4,0xe0508a)
    }
  },

  macambira(lb,rng,{variant,season}){
    const dry=seca(season)
    const n=[3,2,5][variant]
    for(let r=0;r<n;r++){
      const az0=r*2.39996+variant,off=r?.4+.25*rng():0
      const center=vec(Math.cos(az0)*off,0,Math.sin(az0)*off)
      const k=r?.75+.25*rng():1
      const count=r?13:16
      for(let i=0;i<count;i++){
        const ring=i/count,az=i*2.39996+rng()*.3
        const len=(1.05-.35*ring)*k*(.85+.3*rng())
        const erect=.3+.65*ring
        // Verde-amarelado com as velhas avermelhadas; na seca, tudo avermelha.
        const base=dry?(rng()<.6?0xa4563a:0x8e6a3c):ring<.3&&rng()<.45?0x9a6a3c:ring>.7?0x8aa04a:0x7a9440
        const tip=dry?0xb0603e:(rng()<.4?0x9a6a3a:base)
        folhaArco(lb,center,az,len,.11*k,erect,base,tip)
      }
      if(variant===1&&r===0)for(let i=0;i<6;i++)lb.leaf(center.clone().add(vec(0,.02,0)),L.dir(i*tau/6,.6),.15,.06,0xd0303c,{bend:.1})
    }
  },

  juremaPreta(lb,rng,{variant,growth,season}){
    const dry=seca(season)
    const bark=dry?0x6a625a:0x3e3530
    const stems=[4,3,5][variant],H=[4.4,3.6,5.2][variant]
    const tips=[]
    for(let s=0;s<stems;s++){
      const az=s*tau/stems+rng()*.6+variant
      const tilt=.22+.3*rng(),len=H*(.62+.12*rng())
      const pts=L.path(vec(Math.cos(az)*.05,0,Math.sin(az)*.05),az,tilt,len,4,.25,rng)
      lb.prism(pts,pts.map((_,j)=>.075*(1-.7*j/4)),5,bark,{cap:true,jitter:.06})
      tips.push(pts[4])
      for(let k=0;k<2;k++){
        const p=L.at(pts,.5+.2*k)
        tips.push(...ramos(lb,rng,p,az+(k?1:-1)*(.6+.5*rng()),.8+.3*rng(),len*.4,.035,bark,1,{bend:.3,fan:.8,kids:2}))
      }
    }
    if(dry)return
    // Copa plumosa: tufos pequenos, claros e achatados em camadas.
    const greens=[0x93b25a,0x86a84e,0x9cb866]
    for(const tip of tips){
      for(let k=0;k<2;k++){
        const q=tip.clone().add(vec((rng()-.5)*.35,.05+k*.08,(rng()-.5)*.35))
        lb.blob(q,.26+.1*rng(),greens[Math.floor(rng()*3)],{squash:.45,stretch:1.2,rough:.5})
      }
      if(growth>.8&&rng()<.5)for(let k=0;k<3;k++){
        const a=rng()*tau,q=tip.clone().add(vec(Math.cos(a)*.3,.12,Math.sin(a)*.3))
        lb.cone(q,q.clone().add(vec(Math.cos(a)*.04,.11,Math.sin(a)*.04)),.022,4,0xf4f2e6)
      }
    }
  },

  umbuzeiro(lb,rng,{variant,growth,season}){
    const dry=seca(season)
    const bark=dry?0xb0aca2:0x8c877c
    const H=[5,4.3,5.8][variant],W=[5,4.4,5.8][variant],tb=1+.2*variant,yc=2,V=H-.3-yc
    // Mesma casca de elipsoide achatado da forma realista.
    const dome=r=>yc+V*Math.sqrt(Math.max(0,1-(r/W)**2))
    L.lowTrunk(lb,rng,{height:tb,radius:.32,top:.26,sides:7,segments:2,wobble:.06,color:bark,flare:.35})
    const top=vec(0,tb,0)
    const nb=[7,6,8][variant]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5,d=vec(Math.cos(az),0,Math.sin(az))
      const reach=W*(.6+.2*rng()),pts=[top.clone()]
      for(let j=1;j<=4;j++){
        const t=j/4,rr=reach*t
        const y=tb+(dome(rr)-.55-tb)*Math.min(1,t*1.6)
        const wob=Math.sin(j*2.1+az*3)*.3*t
        pts.push(vec(d.x*rr-d.z*wob,y,d.z*rr+d.x*wob))
      }
      lb.prism(pts,pts.map((_,j)=>.17*(1-.8*j/4)),5,bark,{cap:true,jitter:.06})
      if(dry)for(let k=0;k<3;k++){
        // Na seca a ramagem fina fica à mostra, cinza-clara.
        const p=L.at(pts,.35+.25*k)
        ramos(lb,rng,p,az+(k%2?.7:-.7),.5+.3*rng(),reach*.35,.045,bark,1,{bend:.5,fan:.6,kids:2})
      }
    }
    if(dry)return
    // Bolotas na casca do elipsoide, da coroa até a borda pendente.
    const greens=[0x6f9a48,0x7aa44e,0x669044]
    const n=[30,26,36][variant]
    for(let i=0;i<n;i++){
      const y=1-1.34*(i+.5)/n,s=Math.sqrt(Math.max(0,1-y*y)),a=i*2.39996
      const p=vec(Math.cos(a)*s*W*.9,yc+y*V*.92,Math.sin(a)*s*W*.9)
      lb.blob(p,1.15+.2*rng(),greens[i%3],{squash:.6,rough:.3})
    }
    if(growth>.8)for(let k=0;k<14;k++){
      const a=rng()*tau,rr=W*(.8+.15*rng())
      lb.blob(vec(Math.cos(a)*rr,yc-.6-rng()*.4,Math.sin(a)*rr),.05,0xc8c850,{rough:.1})
    }
  },

  juazeiro(lb,rng,{variant,growth,season}){
    const H=[7,6,8.2][variant],R=[3,2.6,3.5][variant],tb=1.4+.3*variant
    const trunk=L.lowTrunk(lb,rng,{height:tb,radius:.28,top:.22,sides:7,segments:2,wobble:.05,color:0x6e6556,flare:.2})
    const top=trunk[trunk.length-1],center=vec(0,H-R*.95,0)
    for(let i=0;i<4;i++){
      const az=i*tau/4+rng()*.6
      L.lowBranch(lb,rng,top,az,.45+.25*rng(),(center.y-tb)*1.1+R*.2,.12,0x6e6556,.2)
    }
    // Verde vivo o ano todo: só escurece um pouco na seca.
    const greens=seca(season)?[0x3c8030,0x468a36,0x357428]:[0x3f8a30,0x4a9a36,0x377e2a]
    const n=14
    for(let i=0;i<n;i++){
      const y=1-1.6*(i+.5)/n,rr=Math.sqrt(Math.max(0,1-y*y)),a=i*2.39996
      const p=center.clone().add(vec(Math.cos(a)*rr*R*.72,y*R*.6,Math.sin(a)*rr*R*.72))
      lb.blob(p,R*(.42+.1*rng()),greens[i%3],{squash:.85,rough:.22,detail:i%3===0?1:0})
    }
    lb.blob(center,R*.75,greens[0],{squash:.8,rough:.15,detail:1})
    if(growth>.8)for(let k=0;k<14;k++){
      const a=rng()*tau,y=(rng()-.4)*R*.8,rr=R*.92*Math.sqrt(Math.max(.1,1-(y/R)**2))
      lb.blob(center.clone().add(vec(Math.cos(a)*rr,y,Math.sin(a)*rr)),.06,0xe8c43a,{rough:.1})
    }
  }
}
