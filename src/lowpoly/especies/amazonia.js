import * as L from '../formas.js'
import {Vector3} from 'three'

// id -> (lb,rng,{variant,growth,season,profile})=>void. Ver src/brasil/LEIA-ME.md.
// Amazônia: mesmas silhuetas de src/brasil/amazonia.js com poucas faces.
const tau=Math.PI*2
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const seca=s=>s==='winter'
const flat=a=>vec(Math.cos(a),0,Math.sin(a))

// Tronco de base fora da origem (touceira de açaí).
function stem(lb,base,{height,radius,top,az,lean,color,sides=5,segments=4}){
  const d=vec(Math.cos(az),0,Math.sin(az)),pts=[]
  for(let j=0;j<=segments;j++){
    const t=j/segments,off=lean*height*(t*.4+t*t*.6)
    pts.push(vec(base.x+d.x*off,t*height,base.z+d.z*off))
  }
  lb.prism(pts,pts.map((_,j)=>radius+(top-radius)*j/segments),sides,color,{cap:false})
  return pts
}

// Sapopema: placa grossa em curva côncava do tronco ao chão.
function sapopema(lb,az,{r,height,reach,thick,color}){
  const d=vec(Math.cos(az),0,Math.sin(az)),n=vec(-d.z,0,d.x),steps=4
  const pts=[]
  for(let i=0;i<=steps;i++){
    const s=i/steps
    pts.push({x:r*.5+(reach-r*.5)*s,y:height*Math.pow(1-s,1.7)+.02,w:thick*(1-.6*s)})
  }
  const at=(x,y,side,w)=>vec(d.x*x+n.x*side*w*.5,y,d.z*x+n.z*side*w*.5)
  for(let i=1;i<pts.length;i++){
    const A=pts[i-1],B=pts[i]
    for(const side of [-1,1])lb.quad(at(A.x,0,side,A.w),at(B.x,0,side,B.w),at(B.x,B.y,side,B.w),at(A.x,A.y,side,A.w),color,.08)
    lb.quad(at(A.x,A.y,-1,A.w),at(B.x,B.y,-1,B.w),at(B.x,B.y,1,B.w),at(A.x,A.y,1,A.w),color,.08)
  }
}

// Folha da vitória-régia: disco com aba virada (verde dentro, vinho fora).
function padVitoria(lb,c,R,{rim,top,inner,outer,sides=12}){
  const ring=f=>Array.from({length:sides},(_,i)=>{const a=i*tau/sides;return c.clone().add(vec(Math.cos(a)*R*f,.01,Math.sin(a)*R*f))})
  const mid=ring(.55),edge=ring(.95)
  const center=c.clone().add(vec(0,.008,0))
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides
    lb.tri(center,mid[j],mid[i],top,.06)
    lb.quad(mid[i],mid[j],edge[j],edge[i],i%2?top:shade(top,.9),.04)
    const up=p=>p.clone().add(vec(0,rim,0))
    const outA=c.clone().add(vec(Math.cos(i*tau/sides)*R,-.01,Math.sin(i*tau/sides)*R))
    const outB=c.clone().add(vec(Math.cos(j*tau/sides)*R,-.01,Math.sin(j*tau/sides)*R))
    lb.quad(edge[i],edge[j],up(outB).setY(c.y+rim),up(outA).setY(c.y+rim),inner,.06)
    lb.quad(outB,outA,up(outA).setY(c.y+rim),up(outB).setY(c.y+rim),outer,.06)
  }
}

function shade(color,k){
  const r=Math.min(255,((color>>16)&255)*k),g=Math.min(255,((color>>8)&255)*k),b=Math.min(255,(color&255)*k)
  return (r<<16)|(g<<8)|b
}

// Flor: pétalas em losango abertas em taça.
function flor(lb,rng,c,{r,petal,inner,sepal}){
  const layers=[[4,.1,r*1.05,sepal],[8,.35,r,petal],[7,.8,r*.7,inner]]
  for(const [k,[n,e,len,col]] of layers.entries())for(let i=0;i<n;i++){
    const a=i*tau/n+k*.4
    lb.leaf(c.clone().add(vec(0,k*.01,0)),L.dir(a,Math.PI/2-e),len,len*.6,col,{bend:-.1,jitter:.08})
  }
}

// Frondes de açaí: ráquis e folíolos pendentes em franja.
function frondeAcai(lb,rng,base,az,{length,tilt,color,rachis,pairs=7,leaflet=.7}){
  const pts=L.path(base,az,tilt,length,3,.9,rng)
  lb.prism(pts,pts.map((_,j)=>.03*(1-.7*j/(pts.length-1))),3,rachis,{cap:false})
  for(let i=1;i<=pairs;i++){
    const t=.15+.85*i/pairs,p=L.at(pts,t)
    const d=L.at(pts,Math.min(1,t+.05)).sub(L.at(pts,Math.max(0,t-.05))).normalize()
    const side=vec(-d.z,0,d.x).normalize()
    const len=leaflet*Math.sin(Math.PI*(.2+.75*t))
    for(const s of [-1,1]){
      const ld=side.clone().multiplyScalar(s*.35).add(vec(0,-1,0)).normalize()
      lb.leaf(p,ld,len,.065,color,{up:side.clone().multiplyScalar(s),bend:.05})
    }
  }
}

export const lowpoly={
  vitoriaRegia(lb,rng,{variant,growth,season}){
    const top=seca(season)?0x6b7a34:0x557f2e
    const n=[3,4,5][variant],pads=[]
    for(let i=0;i<n;i++){
      const R=[.95,.75,.6,.5,.45][i]*(.9+.2*rng())*[1,1.05,.95][variant]
      let c
      for(let tries=0;tries<30;tries++){
        const a=rng()*tau,dist=i?(R+pads[0].R)*(.95+.3*rng()):0
        c=vec(Math.cos(a)*dist,0,Math.sin(a)*dist)
        if(pads.every(p=>Math.hypot(p.c.x-c.x,p.c.z-c.z)>p.R+R+.03))break
      }
      pads.push({c,R})
      padVitoria(lb,c,R,{rim:[.09,.08,.1][variant]*Math.min(1,R+.25),top,inner:0x7f6a34,outer:0x8b2f2c,sides:i?10:12})
    }
    if(growth>=.7){
      const a=rng()*tau,p0=pads[0]
      const c=vec(Math.cos(a)*(p0.R+.12),.02,Math.sin(a)*(p0.R+.12))
      const pink=variant===1
      flor(lb,rng,c,{r:.2,petal:pink?0xe58aa8:0xf6f3ea,inner:pink?0xd06a90:0xf2c8cc,sepal:0x6a3a34})
    }
  },

  acaizeiro(lb,rng,{variant,growth,season}){
    const leaf=seca(season)?0x5a7a36:0x4a7531
    const stems=[4,5,6][variant],H=[14,13,15][variant]
    for(let s=0;s<stems;s++){
      const az=s*2.39996+variant,off=s?.25+.25*rng():.05
      const base=vec(Math.cos(az)*off,0,Math.sin(az)*off)
      const k=s?.55+.4*rng():1
      const pts=stem(lb,base,{height:H*.8*k,radius:.09,top:.075,az,lean:s?.04+.05*rng():.015,color:0x8a8576})
      const top=pts[pts.length-1],crown=top.clone().add(vec(0,H*.09*k,0))
      lb.prism([top,crown],[.1,.075],5,0x6f7a3e)
      const n=Math.round(10*(s?.8:1))
      for(let i=0;i<n;i++){
        frondeAcai(lb,rng,crown,i*2.39996+rng()*.3,{length:2.8*k*(.85+.3*rng()),tilt:.2+1.25*i/n+rng()*.15,
          color:leaf,rachis:0x6a7a3c,leaflet:1.0*k,pairs:6})
      }
      if(growth>=.7&&s<3){
        const a=az+.8,d=vec(Math.cos(a),0,Math.sin(a))
        const c=top.clone().add(vec(d.x*.25,-.4*k,d.z*.25))
        lb.prism([top.clone().add(vec(0,-.05,0)),c],[.02,.015],3,0x8a6a3a,{cap:false})
        lb.blob(c.clone().add(vec(d.x*.08,-.25*k,d.z*.08)),.2*k,0x2e1a2c,{squash:1.7,rough:.35,detail:1,jitter:.2})
      }
    }
  },

  acaiSolteiro(lb,rng,{variant,growth,season}){
    const leaf=seca(season)?0x5a7a36:0x46702e
    const H=[18,16,20][variant],stipe=H*.8
    // Cone de raízes-escora avermelhadas na base do estipe único.
    const nr=[9,8,10][variant]
    for(let i=0;i<nr;i++){
      const az=i*2.39996+rng()*.3,d=flat(az),y=.35+.8*rng(),reach=.28+.25*rng()+y*.15
      lb.prism([vec(d.x*.07,y,d.z*.07),vec(d.x*reach*.55,y*.42,d.z*reach*.55),vec(d.x*reach,0,d.z*reach)],[.025,.022,.018],3,0x9a4c34,{cap:false})
    }
    lb.prism([vec(),vec(0,.62,0)],[.07,.1],5,0x9a4c34,{cap:false})
    const lean=flat(rng()*tau).multiplyScalar((.012+.008*variant)*stipe),pts=[]
    for(let j=0;j<=4;j++){const t=j/4;pts.push(vec(lean.x*t*t,.6+(stipe-.6)*t,lean.z*t*t))}
    lb.prism(pts,pts.map((_,j)=>.11-.025*j/4),5,0x8e8a7a,{cap:false})
    const top=pts[pts.length-1],crown=top.clone().add(vec(0,H*.1,0))
    lb.prism([top,crown],[.12,.085],5,0x6c8a3e)
    const n=[11,9,12][variant]
    for(let i=0;i<n;i++){
      frondeAcai(lb,rng,crown,i*2.39996+rng()*.3,{length:3.1*(.85+.25*rng()),tilt:.25+1.15*i/n+rng()*.12,
        color:leaf,rachis:0x6a7a3c,leaflet:1.05,pairs:6})
    }
    if(growth>=.7)for(let c=0;c<2;c++){
      const a=rng()*tau+c*2.8,d=flat(a)
      const s=top.clone().add(vec(0,-.08-.3*c,0)),e=s.clone().add(vec(d.x*.3,-.35,d.z*.3))
      lb.prism([s,e],[.02,.015],3,0x8a6a3a,{cap:false})
      lb.blob(e.clone().add(vec(d.x*.08,-.28,d.z*.08)),.22,0x2e1a2c,{squash:1.7,rough:.35,detail:1,jitter:.2})
    }
  },

  castanheira(lb,rng,{variant,growth,season}){
    const H=[35,31,38][variant],fuste=H*[.7,.66,.72][variant]
    const green=seca(season)?0x4a6a2e:0x3e6028
    const pts=L.lowTrunk(lb,rng,{height:fuste,radius:[1,.85,1.1][variant],top:.55,sides:7,segments:3,wobble:.004,color:0x5e5246,flare:.4})
    const top=pts[pts.length-1],R=H*[.3,.28,.27][variant],crown=H-top.y
    const nb=[6,7,8][variant],clumps=[]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5,tilt=.85+.25*rng()
      const len=R/Math.sin(tilt)*(.8+.25*rng())
      const b=L.lowBranch(lb,rng,L.at(pts,.9+.1*rng()),az,tilt,len,.3,0x5e5246,.25)
      clumps.push(b[b.length-1].clone().add(vec(0,1.6,0)))
      const sb=L.lowBranch(lb,rng,L.at(b,.55),az+(rng()-.5)*1.4,tilt-.25,len*.45,.12,0x5e5246,.2)
      clumps.push(sb[sb.length-1].clone().add(vec(0,1.2,0)))
    }
    for(const c of clumps)lb.blob(c,R*(.3+.08*rng()),green,{squash:.5,rough:.3,jitter:.18})
    lb.blob(top.clone().add(vec(0,crown*.6,0)),R*.6,shade(green,1.08),{squash:.45,rough:.25,detail:1,jitter:.15})
    if(growth>=.7)for(let f=0;f<10;f++){
      const c=clumps[f%clumps.length]
      lb.blob(c.clone().add(vec((rng()-.5)*R*.3,-crown*.22,(rng()-.5)*R*.3)),.16,0x6b4a2a,{rough:.15})
    }
  },

  seringueira(lb,rng,{variant,growth,season,profile}){
    const H=[22,20,24][variant],fuste=H*[.42,.38,.46][variant]
    const r0=[.38,.34,.42][variant],r1=r0*.6
    const pts=L.lowTrunk(lb,rng,{height:fuste,radius:r0,top:r1,sides:7,segments:3,lean:.02+.02*variant,wobble:.01,color:0xa39a86,flare:.15})
    // Painel de sangria: meia espiral inclinada com cortes escuros, látex
    // branco no corte novo e a tigelinha embaixo.
    const y0=1.55,slope=.3,a0=rng()*tau,span=Math.PI,steps=6
    const surf=(a,y,dr=.03)=>{
      const t=y/fuste,c=L.at(pts,t),r=(r0+(r1-r0)*t)*1.0+dr
      return vec(c.x+Math.cos(a)*r,y,c.z+Math.sin(a)*r)
    }
    for(let i=0;i<steps;i++){
      const aA=a0+span*i/steps,aB=a0+span*(i+1)/steps
      const yA=y0-slope*r0*span*i/steps,yB=y0-slope*r0*span*(i+1)/steps
      lb.quad(surf(aA,yA-.55),surf(aB,yB-.55),surf(aB,yB),surf(aA,yA),0xa07e52,.05)
      for(let k=1;k<4;k++){
        const dy=.13*k
        lb.quad(surf(aA,yA-dy-.03,.04),surf(aB,yB-dy-.03,.04),surf(aB,yB-dy,.04),surf(aA,yA-dy,.04),0x4a3424,.05)
      }
      lb.quad(surf(aA,yA-.035,.05),surf(aB,yB-.035,.05),surf(aB,yB+.01,.05),surf(aA,yA+.01,.05),0xf4f1e8,.02)
    }
    const aE=a0+span,yE=y0-slope*r0*span
    const q=surf(aE,yE-.3,.1)
    lb.cone(q.clone().add(vec(0,.07,0)),q.clone().add(vec(0,-.03,0)),.09,6,0x3a3430,{cap:false,jitter:.04})
    lb.disc(q.clone().add(vec(0,.06,0)),.075,6,0xf4f1e8,{jitter:.02})
    lb.quad(surf(aE,yE,.05),surf(aE+.08,yE,.05),surf(aE+.08,yE-.22,.06),surf(aE,yE-.22,.06),0xf4f1e8,.02)
    // Copa ovalada. Semidecídua: na seca fica só a fração dryLeaves dos
    // tufos de folha (escolha determinística pelo rng), parte amarelada.
    const top=pts[pts.length-1],crown=H-fuste,nb=[5,6,6][variant]
    const green=0x4c7a32,dry=seca(season),keep=profile?.dryLeaves??.4
    // Galhos e sorteios primeiro, para a copa ter o mesmo desenho em toda
    // estação; depois as bolotas.
    const tufts=[]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.6,tilt=.35+.35*rng()
      const b=L.lowBranch(lb,rng,L.at(pts,.75+.25*rng()),az,tilt,crown*.6*(.8+.3*rng()),.13,0xa39a86,.3)
      for(const p of [L.at(b,.6),b[b.length-1]])tufts.push({p,r:crown*(.15+.04*rng()),k:rng(),tone:rng()})
    }
    for(const {p,r,k,tone} of tufts){
      if(dry&&k>keep)continue
      const col=dry&&tone<.35?0xc89a3a:shade(green,.9+.2*tone)
      lb.blob(p,r,col,{squash:.95,rough:.3,jitter:.16})
    }
    // O tufo do alto fica sempre (a copa não some), mais ralo na seca.
    lb.blob(top.clone().add(vec(0,crown*.7,0)),crown*(dry?.2:.24),dry?shade(green,1.1):green,{squash:1.1,rough:.25,detail:1,jitter:.14})
  },

  cacaueiro(lb,rng,{variant,growth,season}){
    const H=[6,5.2,6.8][variant],jorq=[1.5,1.2,1.8][variant]
    const pts=L.lowTrunk(lb,rng,{height:jorq,radius:.11,top:.09,sides:6,segments:2,lean:.04,wobble:.02,color:0x6a5a48})
    const top=pts[pts.length-1],nb=[3,4,5][variant]
    const green=seca(season)?0x4a6a2c:0x3f6a2a
    const limbs=[]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5,tilt=.6+.3*rng()
      const len=(H-jorq)*(.95+.15*rng())
      const b=L.lowBranch(lb,rng,top,az,tilt,len,.075,0x6a5a48,.45)
      limbs.push(b)
      const e=b[b.length-1]
      lb.blob(e.clone().add(vec(0,-.25,0)),1.15+.2*rng(),shade(green,.9+.2*rng()),{squash:.65,rough:.3,jitter:.15})
      lb.blob(L.at(b,.6).add(vec(0,.1,0)),.85,shade(green,.85),{squash:.7,rough:.3,jitter:.15})
      // Folhas grandes pendentes na borda da copa.
      for(let k=0;k<9;k++){
        const a=az+(k-4)*.38,p=e.clone().add(vec(Math.cos(a)*1,-.5,Math.sin(a)*1))
        lb.leaf(p,L.dir(a,2.75),.42,.15,k===8&&rng()<.5?0x9a5a3a:shade(green,1.1),{up:vec(Math.cos(a),0,Math.sin(a)),bend:.1})
      }
    }
    lb.blob(top.clone().add(vec(0,(H-jorq)*.72,0)),1.3,green,{squash:.7,rough:.3,jitter:.15})
    if(growth>=.7){
      const colors=[0xe4b628,0xd2552a,0x8fa23a]
      const nf=[9,11,14][variant]
      for(let i=0;i<nf;i++){
        const onTrunk=i<nf*.6
        const c=onTrunk?L.at(pts,.25+.7*rng()):L.at(limbs[i%limbs.length],.06+.28*rng())
        const a=onTrunk?i*2.39996:rng()*tau,out=vec(Math.cos(a),0,Math.sin(a))
        const p=c.clone().addScaledVector(out,(onTrunk?.12:.07)+.06).add(vec(0,-.12,0))
        lb.blob(p,.085,colors[Math.floor(rng()*3)],{squash:1.6,rough:.08,jitter:.06,dir:out.clone().multiplyScalar(.25).add(vec(0,1,0))})
      }
    }
  },

  guarana(lb,rng,{variant,growth,season}){
    const H=[2.5,2.2,2.8][variant]
    const green=seca(season)?0x3a5e2a:0x2f5a26
    const ns=[6,7,8][variant]
    const rx=H*.36,ry=H*.33,cy=H*.5
    // Ramos arqueados que saem da base e somem na ramagem.
    for(let i=0;i<ns;i++){
      const az=i*tau/ns+rng()*.6
      const pts=L.path(vec(),az,.25+.3*rng(),H*.75,3,.8,rng)
      lb.prism(pts,pts.map((_,j)=>.025*(1-.5*j/(pts.length-1))),3,0x6a5a3e,{cap:false})
    }
    // Ramagem em domo: bolotas na casca de um elipsoide e folhas soltas.
    const nb=[12,11,14][variant]
    for(let i=0;i<nb;i++){
      const az=i*2.39996+rng()*.3,ny=-.2+1.1*(i/nb),s=Math.sqrt(Math.max(0,1-ny*ny))
      const p=vec(Math.cos(az)*s*rx*.8,cy+ny*ry*.8,Math.sin(az)*s*rx*.8)
      lb.blob(p,H*(.16+.05*rng()),shade(green,.85+.3*rng()),{squash:.8,rough:.35,jitter:.2})
      if(i%2===0)lb.leaf(p.clone().add(vec(Math.cos(az)*H*.15,0,Math.sin(az)*H*.15)),L.dir(az,1.9),.3,.12,shade(green,1.15),{up:vec(0,1,0),bend:.15})
    }
    lb.blob(vec(0,cy,0),rx*.75,green,{squash:.9,rough:.3,jitter:.15})
    if(growth>=.7){
      // Cachos de cápsulas vermelhas na superfície; as abertas mostram o "olho".
      const nc=[7,6,8][variant]
      for(let k=0;k<nc;k++){
        const az=k*2.39996+.7,ny=-.1+.6*rng(),s=Math.sqrt(1-ny*ny)
        const c=vec(Math.cos(az)*s*(rx+.12),cy+ny*ry,Math.sin(az)*s*(rx+.12))
        const out=vec(Math.cos(az),.2,Math.sin(az)).normalize()
        for(let f=0;f<5;f++){
          const p=c.clone().add(vec((rng()-.5)*.08,-f*.045,(rng()-.5)*.08))
          lb.blob(p,.045,0xd02a1e,{rough:.1,jitter:.08})
          if(f%2===0&&f<4){
            lb.blob(p.clone().addScaledVector(out,.035),.028,0xf4f0e4,{rough:.05,jitter:.02})
            lb.blob(p.clone().addScaledVector(out,.056),.016,0x1a1412,{rough:.05,jitter:.02})
          }
        }
      }
    }
  },

  sumauma(lb,rng,{variant,growth,season}){
    const H=[40,36,44][variant],fuste=H*[.76,.74,.78][variant],r0=[1.4,1.25,1.55][variant]
    const bark=0x9a998c
    const pts=L.lowTrunk(lb,rng,{height:fuste,radius:r0,top:r0*.6,sides:8,segments:3,wobble:.003,color:bark,flare:.2})
    const nbut=[5,6,7][variant]
    for(let i=0;i<nbut;i++){
      sapopema(lb,i*tau/nbut+(rng()-.5)*.5,{r:r0,height:H*(.17+.06*rng()),reach:r0+H*(.13+.06*rng()),thick:.45,color:shade(bark,.95)})
    }
    const top=pts[pts.length-1],R=H*[.45,.42,.48][variant],crown=H-fuste
    // Na seca a sumaúma perde as folhas e mostra a paina.
    const bare=seca(season)
    const green=0x6a9442,clumps=[]
    for(let t=0;t<2;t++){
      const nb=[6,7,7][variant]-t
      for(let i=0;i<nb;i++){
        const az=i*tau/nb+t*.5+rng()*.4,tilt=1.3-.15*t+rng()*.1
        const len=R*(t?.65:1)*(.8+.25*rng())
        const b=L.lowBranch(lb,rng,L.at(pts,t?1:.93),az,tilt,len,t?.28:.4,bark,-.25)
        clumps.push({c:b[b.length-1].clone().add(vec(0,crown*.18,0)),r:R*.3})
        clumps.push({c:L.at(b,.55).add(vec(0,crown*.22,0)),r:R*.24})
      }
    }
    clumps.push({c:top.clone().add(vec(0,crown*.45,0)),r:R*.4})
    for(const {c,r} of clumps){
      if(bare){
        if(growth>=.7&&rng()<.5)lb.blob(c,.5,0xe8e2d0,{rough:.4})
        continue
      }
      lb.blob(c,r,shade(green,.9+.2*rng()),{squash:.35,rough:.3,jitter:.15})
    }
  },

  heliconia(lb,rng,{variant,growth,season}){
    const H=[2,1.7,2.35][variant]
    const leaf=season==='winter'?0x55803a:0x3f7a35
    const shoots=4+variant,tops=[]
    for(let s=0;s<shoots;s++){
      const az=s*2.39996+rng()*.4,r=.06+.12*rng(),d=flat(az)
      const base=d.clone().multiplyScalar(r),sh=H*(.42+.16*rng())
      const top=base.clone().add(vec(d.x*sh*.08,sh,d.z*sh*.08))
      lb.prism([base,top],[.035,.024],5,0x58783a,{cap:false})
      tops.push({top,az})
      for(let k=0;k<3;k++){
        const la=az+k*2.3+(rng()-.5)*.6
        const pet=L.path(top,la,.25+.15*k,H*.12,1)
        lb.prism(pet,[.014,.012],3,0x58783a,{cap:false})
        const len=H*(.5+.1*rng())*(1-k*.12)
        lb.leaf(pet[1],flat(la).multiplyScalar(.6).add(vec(0,.8,0)).normalize(),len*.95,len*.28,leaf,{bend:.22,fold:.12})
      }
    }
    if(growth<.7)return
    for(let f=0;f<1+(variant>0);f++){
      const {top,az}=tops[f],d=flat(az),side=vec(-d.z,0,d.x)
      const p0=top.clone().add(vec(0,H*.12,0))
      const p1=p0.clone().add(vec(d.x*.15,-.04,d.z*.15))
      lb.prism([top,p0,p1],[.02,.016,.014],4,0x58783a,{cap:false})
      const n=[8,6,10][variant],len=[.55,.42,.65][variant]
      const pts=[p1]
      for(let k=1;k<=n;k++)pts.push(p1.clone().add(vec(side.x*(k%2?.015:-.015),-len*k/n,side.z*(k%2?.015:-.015))))
      lb.prism(pts,pts.map(()=>.012),3,0xc4221a,{cap:false})
      for(let k=1;k<=n;k++){
        const t=k/n,s=k%2?1:-1,span=.16*(1-.5*t)+.045
        const dir=side.clone().multiplyScalar(s).add(vec(0,.75,0)).normalize()
        const tip=lb.leaf(pts[k],dir,span,.085*(1-.35*t),0xd8271c,{up:d,fold:.3,bend:0})
        lb.leaf(pts[k].clone().addScaledVector(dir,span*.62).addScaledVector(d,.004),dir,span*.42,.075*(1-.35*t),0xf3cf2c,{up:d,fold:.3,bend:0})
        if(tip&&k===n)lb.blob(tip,.01,0x6c9a3a,{rough:0})
      }
    }
  }

}
