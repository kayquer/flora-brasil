import * as L from '../formas.js'
import {Vector3} from 'three'

// id -> (lb,rng,{variant,growth,season,profile})=>void. Ver src/brasil/LEIA-ME.md.
// Mesmas silhuetas de src/brasil/quintal.js, com paleta plana.
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const tau=Math.PI*2

// Vaso de barro: tronco de cone facetado, borda e terra.
function vaso(lb,{radius=.15,height=.24,color=0xb55e36,soil=0x4a3524,sides=8}){
  lb.prism([vec(0,0,0),vec(0,height*.8,0)],[radius*.7,radius*.98],sides,color,{cap:false,bottom:true,jitter:.05})
  lb.prism([vec(0,height*.8,0),vec(0,height,0)],[radius*1.1,radius*1.1],sides,0xa65230,{cap:false,jitter:.05})
  lb.disc(vec(0,height*.92,0),radius*1.04,sides,soil,{jitter:.05})
  return height*.92
}

// Lâmina com faixas/células de cor (espada, comigo-ninguém-pode).
function lamina(lb,base,az,{span,rise,arch=0,width,rows=5,cols=[-1,1],breadth=null,colorAt,cup=.15}){
  const d=vec(Math.cos(az),0,Math.sin(az)),side=vec(-d.z,0,d.x)
  const shape=breadth??(t=>(.25+.75*Math.sin((.12+t*.88)*Math.PI))*(1-.8*t**4))
  const at=(t,s)=>{
    const c=vec(base.x+d.x*span*t,base.y+rise*t+arch*Math.sin(Math.PI*t),base.z+d.z*span*t)
    const tan=vec(d.x*span,rise+arch*Math.PI*Math.cos(Math.PI*t),d.z*span).normalize()
    const face=side.clone().cross(tan).normalize()
    const w=width*.5*shape(t)
    return c.addScaledVector(side,w*s).addScaledVector(face,cup*w*(1-s*s))
  }
  for(let j=0;j<rows;j++){
    const t0=j/rows,t1=(j+1)/rows
    for(let i=0;i<cols.length-1;i++){
      lb.quad(at(t0,cols[i]),at(t0,cols[i+1]),at(t1,cols[i+1]),at(t1,cols[i]),colorAt(j,i),.06)
    }
  }
}

// Fruto pendente alongado (pimenta).
function pingente(lb,top,len,r,color,az,curl=.3){
  const d=vec(Math.cos(az),0,Math.sin(az))
  const pts=[0,.35,.7,1].map(t=>top.clone().add(vec(d.x*Math.sin(curl*t*3)*len*.25,-.015-len*t,d.z*Math.sin(curl*t*3)*len*.25)))
  lb.prism([top,pts[0]],[r*.3,r*.3],3,0x4f8a2e,{cap:false})
  lb.prism(pts,[r*.8,r,r*.7,0],4,color,{cap:false,jitter:.08})
}

function folhaTri(lb,p,az,size,color,down=-.15){
  for(const [o,s] of [[0,1],[-.75,.85],[.75,.85]])lb.leaf(p,L.dir(az+o,Math.PI/2-down),.1*size*s,.06*size,color,{bend:.1})
}

export const lowpoly={
  couveManteiga(lb,rng,{variant,season}){
    const height=[.72,.58,.9][variant],az=rng()*tau
    const pts=L.path(vec(),az,[.06,.14,.03][variant],height,4,[.05,.12,.02][variant],rng)
    lb.prism(pts,pts.map((_,j)=>.026-.008*j/4),5,0x8fa38a,{cap:true})
    for(let k=0;k<6;k++){
      const p=L.at(pts,.15+.6*k/6),a=k*2.39996
      lb.blob(p.clone().add(vec(Math.cos(a)*.024,0,Math.sin(a)*.024)),.012,0xcfd2b4,{squash:.5,rough:.1})
    }
    const leaf=season==='winter'?0x6a9478:0x5a8e82
    const n=[14,11,16][variant]
    const round=t=>(.35+.65*Math.sin(Math.PI*Math.min(1,.12+t*.88)))*(1-.5*t**6)
    for(let i=0;i<n;i++){
      const f=i/n,a=i*2.39996+rng()*.3,p=L.at(pts,.6+.4*f)
      const len=(.4-.16*f)*(.9+.2*rng()),tilt=1.45-.95*f
      const pe=p.clone().addScaledVector(L.dir(a,tilt-.25),.07+.05*(1-f))
      lb.prism([p,pe],[.009,.007],3,0x8fa38a,{cap:false})
      const c=f>.75?0x7fa79a:leaf
      lamina(lb,pe,a,{span:len*Math.sin(tilt),rise:len*Math.cos(tilt)-.08*(1-f),arch:len*.14,width:len*.78,rows:3,
        cols:[-1,-.08,.08,1],breadth:round,cup:.28,colorAt:(j,k)=>k===1?0xd6e2c6:c})
    }
  },

  alface(lb,rng,{variant}){
    const size=[1,.85,1.15][variant]
    const rings=[[9,.19,1.35,.16,0x86c94a],[7,.14,.9,.14,0x9fd85c],[5,.1,.35,.11,0xc9ea8c]]
    for(const [r,[n,len,tilt,w,c]] of rings.entries())for(let i=0;i<n;i++){
      const az=i*tau/n+r*.55+rng()*.3,k=size*(.85+.3*rng())
      const base=vec(0,r*.012,0)
      // Folha crespa: losango + babado em triângulos alternados na borda.
      const tip=lb.leaf(base,L.dir(az,tilt),len*k,w*k,c,{bend:.12,fold:.3})
      const mid=base.clone().addScaledVector(L.dir(az,tilt),len*k*.55)
      const side=vec(-Math.sin(az),0,Math.cos(az))
      for(const s of [-1,1]){
        const e=mid.clone().addScaledVector(side,s*w*k*.55)
        lb.tri(e,e.clone().addScaledVector(L.dir(az,tilt),len*k*.25).add(vec(0,.02,0)),
          e.clone().addScaledVector(side,s*w*k*.15).add(vec(0,.03,0)),c,.2)
      }
      void tip
    }
  },

  cebolinha(lb,rng,{variant,growth}){
    const height=[.42,.34,.48][variant],count=[18,13,22][variant]
    for(let i=0;i<count;i++){
      const az=rng()*tau,r=.025*rng(),base=vec(Math.cos(az)*r,0,Math.sin(az)*r)
      lb.prism([base,base.clone().add(vec(0,.05,0))],[.008,.008],4,0xe4e9cc,{cap:false})
      const pts=L.path(base.clone().add(vec(0,.045,0)),az,.06+.28*rng(),height*(.65+.4*rng()),3,.35*rng(),rng)
      lb.prism(pts,[.007,.0065,.005,0],4,0x4c8e3a,{cap:false,jitter:.1})
    }
    if(growth>.7&&variant!==1){
      const az=rng()*tau,top=vec(Math.cos(az)*.03,height*1.05,Math.sin(az)*.03)
      lb.prism([vec(),top],[.006,.006],3,0x5c9a44,{cap:false})
      lb.blob(top.clone().add(vec(0,.02,0)),.024,0xe9ead2,{rough:.2})
    }
  },

  pimentaDedoDeMoca(lb,rng,{variant,growth,season}){
    const height=[.8,.66,.95][variant]
    const main=L.path(vec(),rng()*tau,.05,height*.2,2,0,rng)
    lb.prism(main,[.016,.013,.011],5,0x5d7a3a,{cap:false})
    const fork=main[main.length-1],tips=[]
    const leaf=season==='winter'?0x52803a:0x3f7a2e
    const primaries=[3,3,4][variant]
    for(let i=0;i<primaries;i++){
      const az=i*tau/primaries+rng()*.6
      const p=L.lowBranch(lb,rng,fork,az,.45+.3*rng(),height*.42,.01,0x5d7a3a,.25)
      const s=L.lowBranch(lb,rng,L.at(p,.6),az+.8,.7,height*.3,.006,0x5d7a3a,.35)
      tips.push(p,s)
    }
    // Folhagem: bolotas achatadas sobrepostas formando um arbusto redondo.
    lb.blob(fork.clone().add(vec(0,height*.32,0)),height*.3,leaf,{squash:.7,rough:.3,detail:0})
    for(const [i,pts] of tips.entries()){
      const end=pts[pts.length-1]
      lb.blob(end.clone().add(vec(0,-.01,0)),height*.15,i%3?leaf:0x4a8a36,{squash:.65,rough:.3})
      lb.blob(L.at(pts,.5).add(vec(0,.02,0)),height*.12,leaf,{squash:.65,rough:.3})
      if(growth<.7)continue
      const nf=i%3===0?3:2
      for(let f=0;f<nf;f++){
        const a=rng()*tau,p=L.at(pts,.5+.45*rng()).add(vec(Math.cos(a)*height*.12,-height*.07,Math.sin(a)*height*.12))
        pingente(lb,p,.1+.04*rng(),.011,rng()<.75?0xd2281c:0x4f8f2e,rng()*tau,.2+.3*rng())
      }
    }
  },

  mamoeiro(lb,rng,{variant,growth,season}){
    const height=[4,3.3,4.7][variant],trunkH=height*.84
    const pts=L.lowTrunk(lb,rng,{height:trunkH,radius:.13,top:.075,sides:7,segments:5,lean:[.02,.06,.01][variant],color:0x9a9c80,wobble:.008})
    const top=pts[pts.length-1]
    // Cicatrizes: anéis escuros chapados no tronco.
    for(let k=0;k<6;k++){
      const t=.15+.12*k,p=L.at(pts,t),r=.13+(.075-.13)*t
      lb.prism([p,p.clone().add(vec(0,.03,0))],[r*1.06,r*1.05],7,0x6f7058,{cap:false,jitter:.04})
    }
    lb.prism([top,top.clone().add(vec(0,height*.05,0))],[.07,.02],5,0xa8c56e)
    const n=[13,11,15][variant]
    const leaf=season==='winter'?0x6a9440:0x4c8c38
    for(let i=0;i<n;i++){
      const f=i/n,a=i*2.39996+rng()*.25
      const p=top.clone().add(vec(0,-.25*(1-f)+height*.04*f,0))
      const tilt=.35+1.05*(1-f)+rng()*.15
      const len=height*.18*(.85+.3*rng())
      const pet=L.path(p,a,tilt,len,3,.35*(1-f)+.1,rng)
      lb.prism(pet,[.016,.013,.01,.008],3,0xa8c56e,{cap:false})
      const tip=pet[pet.length-1],dr=tip.clone().sub(pet[pet.length-2]).normalize()
      const az=Math.atan2(dr.z,dr.x),lt=Math.PI/2+Math.max(0,-dr.y*.4)+.05
      for(let k=-3;k<=3;k++)lb.leaf(tip,L.dir(az+k*.45,lt+.05*Math.abs(k)),.6*(1-.1*Math.abs(k)),.26,f<.15?0x8aa040:leaf,{bend:.12,fold:.1})
    }
    if(growth<.7)return
    const fruits=[10,7,13][variant]
    for(let k=0;k<fruits;k++){
      const t=k/fruits,a=k*2.39996+rng()*.4,y=top.y-.22-.55*t
      const pa=L.at(pts,y/trunkH),rr=.075+.065*(1-.3*t)
      // Verdes em cima; os de baixo amadurecem (amarelo-alaranjado).
      const color=t>.6&&k%2?0xf0a030:t>.45&&k%3===0?0xc7b040:0x6f9a3a
      lb.blob(vec(pa.x+Math.cos(a)*(.095+rr*.8),y,pa.z+Math.sin(a)*(.095+rr*.8)),rr*.9,color,{squash:1.65,rough:.04,detail:0})
    }
  },

  maracuja(lb,rng,{variant,growth,season}){
    const W=[1.3,1.1,1.5][variant],H=[1.9,1.8,1.98][variant],wireY=H-.06
    for(const s of [-1,1])lb.box(vec(s*W,H/2,0),[.09,H,.09],0x7a5a3a)
    lb.box(vec(0,wireY,0),[2*W+.1,.012,.012],0x9a9a98,{jitter:0})
    if(variant===2)lb.box(vec(0,1.2,0),[2*W+.1,.012,.012],0x9a9a98,{jitter:0})
    const up=[0,1,2,3,4].map(j=>{const t=j/4;return vec(Math.sin(t*7)*.05*t,wireY*t,Math.cos(t*5)*.03*t)})
    lb.prism(up,[.014,.012,.011,.01,.009],4,0x5a7a38,{cap:false})
    const leaf=season==='winter'?0x4a8030:0x3a7a2e
    const fruit=variant===2?0x5c2246:0xeac42a
    const nodes=[]
    for(const s of [-1,1]){
      const run=[0,1,2,3,4].map(j=>{const t=j/4;return vec(s*t*(W-.06),wireY+.015+Math.sin(t*9)*.015,Math.sin(t*11+s)*.03)})
      lb.prism(run,run.map(()=>.008),3,0x5a7a38,{cap:false})
      for(let j=1;j<=10;j++)nodes.push(L.at(run,j/10))
    }
    // Cortinas pendentes cobertas de folhas trilobadas.
    const curtains=[]
    for(const [k,p] of nodes.entries()){
      const len=.4+.6*rng(),sw=(rng()-.5)*.15
      const c=[0,1,2,3].map(j=>{const t=j/3;return vec(p.x+sw*t,p.y-len*t,p.z+.05*Math.sin(t*3+k))})
      lb.prism(c,c.map(()=>.005),3,0x5a7a38,{cap:false})
      curtains.push(c)
      folhaTri(lb,p,(k%2?1:-1)*Math.PI/2,1.4,leaf,.1)
      const per=Math.max(3,Math.round(len/.09))
      for(let m=0;m<per;m++){
        const q=L.at(c,.08+.9*m/per).add(vec((rng()-.5)*.1,0,0))
        folhaTri(lb,q,(m%2?Math.PI/2:-Math.PI/2)+(rng()-.5)*.9,1.6,m%3?leaf:0x2f6e28,-.6-.5*rng())
      }
      if(growth>.7&&k%4===1){
        // Flor: pétalas brancas e corona roxa em disco, virada para a frente.
        const q=L.at(c,.55).add(vec(0,0,k%2?.06:-.06)),zs=k%2?1:-1
        for(let i=0;i<8;i++){
          const a=i*tau/8,dd=vec(Math.cos(a),Math.sin(a),0)
          lb.tri(q,q.clone().addScaledVector(dd,.045).add(vec(-dd.y*.015,dd.x*.015,0)),q.clone().addScaledVector(dd,.045).add(vec(dd.y*.015,-dd.x*.015,0)),0xf6f4ec,.05)
        }
        const qc=q.clone().add(vec(0,0,zs*.004))
        for(let i=0;i<10;i++){
          const a=i*tau/10,b2=(i+1)*tau/10
          lb.tri(qc,qc.clone().add(vec(Math.cos(a)*.033,Math.sin(a)*.033,0)),qc.clone().add(vec(Math.cos(b2)*.033,Math.sin(b2)*.033,0)),i%2?0x5e2386:0x7a3a9a,.05)
        }
        lb.blob(qc.clone().add(vec(0,0,zs*.006)),.008,0xd8e090,{rough:.1})
      }
    }
    if(growth<.7)return
    const nf=[6,5,8][variant]
    for(let f=0;f<nf;f++){
      const c=curtains[(f*3+1)%curtains.length],p=L.at(c,.3+.5*rng())
      lb.prism([p,p.clone().add(vec(0,-.06,0))],[.003,.003],3,0x5a7a38,{cap:false})
      lb.blob(p.clone().add(vec(0,-.1,0)),.042,fruit,{squash:1.15,rough:.08})
    }
  },

  chuchu(lb,rng,{variant,growth,season}){
    const S=[1,.85,1.2][variant],H=[1.95,1.85,2.02][variant]
    for(const x of [-1,1])for(const z of [-1,1])lb.box(vec(x*S,H/2,z*S),[.08,H,.08],0x7c5c3c)
    for(const s of [-1,1]){
      lb.box(vec(0,H-.03,s*S),[2*S+.08,.06,.06],0x7c5c3c)
      lb.box(vec(s*S,H-.03,0),[.06,.06,2*S+.08],0x7c5c3c)
    }
    const up=[0,1,2,3,4].map(j=>{const t=j/4;return vec(Math.sin(t*6)*.05*t,H*t,Math.cos(t*7)*.05*t)})
    lb.prism(up,[.018,.015,.013,.011,.01],4,0x6a8a3a,{cap:false})
    const leaf=season==='winter'?0x5a9040:0x4c8c34
    // Manto de folhas em camadas sobre o teto.
    const n=[170,130,210][variant]
    for(let i=0;i<n;i++){
      const u=(rng()*2-1)*(S+.1),w=(rng()*2-1)*(S+.1)
      const p=vec(u,H-.02+rng()*.25*(1-.5*Math.max(Math.abs(u),Math.abs(w))/S),w),Lf=.24+.06*rng()
      const az=rng()*tau,tilt=Math.PI/2+(rng()-.6)*.6
      // Folha angulosa: losango largo + duas pontas laterais.
      lb.leaf(p,L.dir(az,tilt),Lf,Lf*.95,i%9===0?0x7ab04a:i%4===0?0x3f7d2c:leaf,{bend:.05,fold:.08})
      if(i%3===0)for(const s of [-1,1])lb.leaf(p,L.dir(az+s*1.1,tilt),Lf*.6,Lf*.45,leaf,{bend:.05,fold:.05})
    }
    // Franja que transborda pelas bordas.
    const perSide=Math.round(S*6)
    for(const [ax,sg] of [[0,1],[0,-1],[1,1],[1,-1]])for(let k=0;k<perSide;k++){
      const s=((k+.5)/perSide*2-1)*S
      const top=ax?vec(sg*(S+.04),H+.02,s):vec(s,H+.02,sg*(S+.04))
      const out=ax?vec(sg,0,0):vec(0,0,sg),azOut=Math.atan2(out.z,out.x)
      const len=.25+.45*rng()
      lb.prism([top,top.clone().add(vec(0,-len,0))],[.005,.004],3,0x6a8a3a,{cap:false})
      for(let m=0;m<3;m++){
        const q=top.clone().add(vec(0,-len*(.15+.3*m),0))
        lb.leaf(q,L.dir(azOut+(rng()-.5)*1.2,2.4),.2,.19,leaf,{bend:.05,fold:.08})
      }
    }
    if(growth<.7)return
    const nf=[13,10,16][variant]
    for(let f=0;f<nf;f++){
      const a=f*2.39996,r=S*(.25+.6*Math.sqrt((f+.5)/nf))
      const top=vec(Math.cos(a)*r,H-.02,Math.sin(a)*r),len=.12+.2*rng()
      lb.prism([top,top.clone().add(vec(0,-len,0))],[.004,.004],3,0x6a8a3a,{cap:false})
      const c=top.clone().add(vec(0,-len-.07,0))
      lb.blob(c,.065,0xb8d880,{squash:1.3,rough:.12})
      lb.blob(c.clone().add(vec(0,-.03,0)),.058,0xaacd72,{squash:.9,rough:.15})
    }
  },

  comigoNinguemPode(lb,rng,{variant,season}){
    const potted=variant!==2
    const ground=potted?vaso(lb,{radius:.16,height:.26}):0
    const canes=[3,2,4][variant]
    const dark=season==='winter'?0x3a6a30:0x2c6a2c
    for(let c=0;c<canes;c++){
      const az=c*tau/canes+rng()*.6,off=.05*(c?1:.2)
      const base=vec(Math.cos(az)*off,ground,Math.sin(az)*off)
      const hgt=[.38,.3,.5][variant]*(.6+.5*rng())*(c?1:1.15)
      const pts=L.path(base,az,.12+.12*rng(),hgt,3,.1,rng)
      lb.prism(pts,[.022,.02,.018,.016],5,0x7a9a5a,{cap:true})
      const leaves=[7,6,8][variant]
      for(let i=0;i<leaves;i++){
        const f=i/leaves,a=i*2.39996+c+rng()*.3,tilt=1.05-.6*f
        const p=L.at(pts,.5+.5*f)
        const pe=p.clone().addScaledVector(L.dir(a,tilt-.3),.09+.05*(1-f))
        lb.prism([p,pe],[.011,.008],3,0x7a9a5a,{cap:false})
        const Lf=(.36-.08*f)*(.9+.2*rng()),seed=rng()*10
        lamina(lb,pe,a,{span:Lf*Math.sin(tilt+.2),rise:Lf*Math.cos(tilt+.2)-.06,arch:Lf*.12,width:Lf*.6,rows:3,
          cols:[-1,-.55,-.18,.18,.55,1],
          colorAt:(j,k)=>j===2&&k!==2||k===0||k===4?dark:k===2?0xe6ebbf:Math.sin(j*2.1+k*1.3+seed)>-.2?0xd8e4a8:0x9cc276})
      }
    }
  },

  espadaDeSaoJorge(lb,rng,{variant}){
    const potted=variant!==2
    const ground=potted?vaso(lb,{radius:[.13,.15,0][variant],height:[.22,.24,0][variant]}):0
    const count=[9,7,13][variant],tall=[.62,.55,.75][variant]
    const breadth=t=>(t<.12?.65+.35*t/.12:1)*(t>.7?Math.pow((1-t)/.3,.8):1)
    for(let i=0;i<count;i++){
      const az=i*2.39996+rng()*.4,spot=potted?.06:.18
      const base=vec(Math.cos(az)*spot*Math.sqrt(rng()),ground-.01,Math.sin(az)*spot*Math.sqrt(rng()))
      const Lf=tall*(.7+.45*rng())*(i<3?1.1:1),lean=.06+.18*rng(),phase=rng()*5
      lamina(lb,base,az,{span:Lf*Math.sin(lean),rise:Lf*Math.cos(lean),arch:-Lf*.03,width:[.075,.065,.07][variant],
        rows:8,cols:[-1,-.8,.8,1],breadth,cup:.25,
        colorAt:(j,k)=>k!==1?0xd9cf5a:(j+Math.floor(Math.sin(j*1.7+phase)*1.4))%2?0x8ea67a:0x2c5233})
    }
  },

  mangueira(lb,rng,{variant,growth,season}){
    const H=[10,8.6,11][variant],trunkH=H*[.22,.25,.2][variant]
    const pts=L.lowTrunk(lb,rng,{height:trunkH,radius:.4,top:.3,sides:7,segments:3,lean:.04,color:0x4a3d30,flare:.4,wobble:.03})
    const top=pts[pts.length-1]
    const base=trunkH+.6,R=H*[.52,.5,.55][variant],Ry=(H-base)/2
    const C=vec(top.x,base+Ry,top.z)
    for(let i=0;i<5;i++)L.lowBranch(lb,rng,top,i*tau/5+rng()*.4,.6+.3*rng(),H*.3,.15,0x4a3d30,.3)
    const leaf=season==='winter'?0x2a5a2a:0x1f4f24
    // Copa: bolotas grandes formando um domo fechado e mais escuro por baixo.
    const N=[22,18,26][variant],spots=[]
    for(let i=0;i<N;i++){
      const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.39996
      const p=vec(C.x+Math.cos(a)*r*R*.78,C.y+(y<-.4?-.4*Ry+(y+.4)*Ry*.4:y*Ry*.8),C.z+Math.sin(a)*r*R*.78)
      lb.blob(p,R*.36,y<-.2?0x1a4520:leaf,{squash:.8,rough:.25,detail:0})
      // Brotação nova avermelhada: tufos pequenos pendentes no alto da copa.
      // Tufo de folhas moles caídas, cor de cobre.
      if(y>.1&&i%2===0&&season!=='winter'){
        const out=vec(p.x-C.x,(p.y-C.y)*R/Ry,p.z-C.z).normalize()
        const q=p.clone().addScaledVector(out,R*.34)
        for(let m=0;m<5;m++){
          const az=m*tau/5+rng()
          lb.leaf(q,L.dir(az,2.3+.3*rng()),.55,.16,m%2?0x9a4630:0xb0583a,{bend:.1,fold:.1})
        }
      }
      if(y<.1&&y>-.7)spots.push(p)
    }
    lb.blob(C,R*.8,leaf,{squash:Ry/R,rough:.15,detail:1})
    if(growth<.7)return
    const groups=[12,9,15][variant]
    for(let g=0;g<groups;g++){
      const p=spots[Math.floor(rng()*spots.length)].clone()
      const out=vec(p.x-C.x,0,p.z-C.z).normalize()
      p.addScaledVector(out,R*.36).add(vec(0,-R*.2,0))
      const end=p.clone().add(vec(0,-.6,0))
      lb.prism([p,end],[.015,.012],3,0x5a6a30,{cap:false})
      for(let f=0;f<3;f++){
        const a=f*tau/3+rng(),c=end.clone().add(vec(Math.cos(a)*.1,-.16,Math.sin(a)*.1))
        lb.prism([end,c],[.008,.008],3,0x5a6a30,{cap:false})
        lb.blob(c.clone().add(vec(0,-.1,0)),.11,f%2?0xd8582a:0xe8a02a,{squash:1.35,rough:.08})
      }
    }
  }
}
