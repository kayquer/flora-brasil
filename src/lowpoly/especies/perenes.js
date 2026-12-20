import * as L from '../formas.js'
import {Vector3} from 'three'

// Cultivos perenes em low poly: café, laranjeira, eucalipto e bananeira.
// id -> (lb,rng,{variant,growth,season,profile})=>void. Ver src/brasil/LEIA-ME.md.
// Estações: 'spring' = primeiras chuvas (florada do café e da laranjeira),
// 'summer' = chuvas (frutos verdes), 'autumn'/'peak' = maturação,
// 'winter' = seca (colheita do café, laranjas maduras).

const tau=Math.PI*2
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)

// Octaedro de 8 faces: cereja, botão, fruto miúdo.
function gem(lb,c,r,color,squash=1){
  const p=[vec(r,0,0),vec(0,0,r),vec(-r,0,0),vec(0,0,-r)].map(v=>v.add(c))
  const top=c.clone().add(vec(0,r*squash,0)),bot=c.clone().add(vec(0,-r*squash,0))
  for(let i=0;i<4;i++){
    lb.tri(p[i],p[(i+1)%4],top,color,.1)
    lb.tri(p[(i+1)%4],p[i],bot,color,.1)
  }
}

function fib(i,n){
  const y=1-2*(i+.5)/n,r=Math.sqrt(Math.max(0,1-y*y)),a=i*2.39996
  return [Math.cos(a)*r,y,Math.sin(a)*r]
}

// Folha de bananeira: nervura e metades caídas, em tiras rasgadas.
function bananaLeaf(lb,rng,base,az,{length,width,tilt,droop,color,rib,tears=.5,stations=5,curl=.35}){
  const pts=L.path(base,az,tilt,length,4,droop,rng)
  lb.prism(pts,pts.map((_,j)=>.04*length/2.2*(1-.7*j/(pts.length-1))),3,rib,{cap:false})
  const pet=.2,seg=(1-pet)/stations
  for(const side of [-1,1]){
    const torn=Array.from({length:stations+1},(_,j)=>j>0&&j<stations&&rng()<tears)
    for(let j=0;j<stations;j++){
      const rows=[0,1].map(end=>{
        const u=pet+seg*(j+end),v=(u-pet)/(1-pet)
        const w=width*.5*Math.max(.15,Math.sqrt(Math.max(0,1-Math.pow(2*v-1,6))))
        const p=L.at(pts,u),d=L.at(pts,Math.min(1,u+.02)).sub(L.at(pts,Math.max(0,u-.02))).normalize()
        const s=vec(-d.z,0,d.x)
        if(s.lengthSq()<1e-6)s.set(1,0,0)
        s.normalize().multiplyScalar(side)
        const cut=torn[j+end]?(end?-1:1)*.32*seg*length:0
        return [p,p.clone().addScaledVector(s,w*.5).addScaledVector(d,cut*.35).add(vec(0,-w*curl*.2,0)),
          p.clone().addScaledVector(s,w).addScaledVector(d,cut).add(vec(0,-w*curl,0))]
      })
      const [A,B]=rows
      lb.quad(A[0],A[1],B[1],B[0],color,.08)
      lb.quad(A[1],A[2],B[2],B[1],color,.12)
    }
  }
  return pts
}

export const lowpoly={
  cafe(lb,rng,{variant,growth,season}){
    const height=[2.5,2.15,2.75][variant],reach=[.9,.78,1][variant]
    const leafA=season==='winter'?0x2d5626:0x24521f,leafB=season==='winter'?0x3d6a2c:0x31682a
    const fruits=growth<.7?null:season==='spring'?[0xf6f4ea,0xfbfaf2]:season==='summer'?[0x6f9e38,0x82ad3e]:
      season==='winter'?[0xa8141c,0x7a1218,0xc8321f]:[0xb5161e,0xd4452a,0x78a43a]
    const stems=variant===2?2:1
    for(let s=0;s<stems;s++){
      const az0=rng()*tau,H=height*(s?.9:1)
      const stem=L.lowTrunk(lb,rng,{height:H,radius:.035,top:.012,sides:5,segments:3,lean:s?.08:.015,az:az0+s*Math.PI,
        color:0x7d7058,wobble:.01})
      const nodes=Math.round((H-.32)/(stems>1?.19:.11))
      for(let k=0;k<nodes;k++){
        if(variant===1&&k<2)continue
        const t=k/(nodes-1),p=L.at(stem,(.3+(H-.45)*t)/H)
        const len=reach*(1-.6*Math.pow(t,1.5))*(.85+.3*rng())
        const tilt=1.12+.38*(1-t)
        for(const side of [0,Math.PI]){
          const az=az0+k*Math.PI/2+side+(rng()-.5)*.25
          const pts=L.path(p,az,tilt,len,2,.3,rng)
          lb.prism(pts,[.014,.01,.005],3,0x5d6e38,{cap:false})
          const pairs=Math.max(2,Math.round(len/(stems>1?.16:.13)))
          for(let i=1;i<=pairs;i++){
            const u=i/pairs,q=L.at(pts,u*.95),d=L.at(pts,Math.min(1,u)).sub(L.at(pts,u*.8)).normalize()
            const a=Math.atan2(d.z,d.x),size=1-.4*u*u
            for(const sd of [-1,1])lb.leaf(q,L.dir(a+sd*(1.15-.35*u),1.72),.34*size,.17*size,(i+k)%2?leafA:leafB,{bend:.12,fold:.1})
            if(fruits&&u>.15&&u<.75){
              const c=q.clone().add(vec(0,-.015,0))
              gem(lb,c,season==='spring'?.028:.024,fruits[(i+k+s)%fruits.length],season==='spring'?.6:1.1)
            }
          }
        }
      }
    }
  },

  laranjeira(lb,rng,{variant,growth,season}){
    const H=[5,4.4,5.6][variant],trunkH=[.7,.55,.85][variant],rx=[2.3,2.1,2.5][variant]
    const low=.3,cy=(H+low)/2,ry=(H-low)/2
    const top=L.lowTrunk(lb,rng,{height:trunkH,radius:.14,top:.11,sides:6,segments:2,color:0x6d6352,wobble:.03}).at(-1)
    for(let i=0;i<3;i++)L.lowBranch(lb,rng,top,i*tau/3+rng()*.4,.6,rx*.6,.07,0x655f44,-.2)
    const greens=season==='winter'?[0x2e5e28,0x3a6c2c,0x27522a]:[0x2a6528,0x22562a,0x357530]
    // Bolota central + bolotas na casca: copa redonda e densa até perto do chão.
    lb.blob(vec(0,cy,0),rx*.82,greens[0],{squash:ry/rx,detail:1,rough:.12})
    const n=[8,7,9][variant],blobs=[]
    for(let i=0;i<n;i++){
      const [x,y,z]=fib(i,n)
      const r=rx*(.48+.1*rng())
      const c=vec(x*rx*.55,cy+y*ry*.55,z*rx*.55)
      if(c.y-r*.8<low*.5)c.y=low*.5+r*.8
      lb.blob(c,r,greens[(i+1)%3],{squash:.85,detail:1,rough:.18})
      blobs.push([c,r])
    }
    if(growth<.7)return
    // Laranjas assentadas na face de fora das bolotas (não flutuam).
    const fruit=season==='spring'?0xfbf8ee:season==='summer'?0x6a9e30:0xf28a1a
    const count=season==="spring"?18:[34,26,40][variant]
    for(let i=0;i<count;i++){
      const [c,r]=blobs[i%blobs.length]
      const out=Math.hypot(c.x,c.z)>1e-3?vec(c.x,0,c.z).normalize():vec(1,0,0)
      const a=Math.atan2(out.z,out.x)+(rng()-.5)*1.6,el=(rng()-.6)*1.1
      const d=vec(Math.cos(a)*Math.cos(el),Math.sin(el)*.85,Math.sin(a)*Math.cos(el))
      const p=c.clone().addScaledVector(d,r*1.04)
      if(p.y<low)continue
      lb.blob(p,season==='spring'?.05:.1,fruit,{rough:.08})
    }
  },

  eucalipto(lb,rng,{variant,season}){
    const H=[22,19.5,24.5][variant],R=[.21,.17,.23][variant],az0=rng()*tau
    const lean=[.006,.012,.004][variant]
    const pts=[],radii=[]
    for(let j=0;j<=7;j++){
      const t=j/7,d=vec(Math.cos(az0),0,Math.sin(az0))
      pts.push(vec(d.x*lean*H*t,t*H,d.z*lean*H*t))
      radii.push(.025+R*Math.pow(1-t,1.15)+(j===0?.05:0))
    }
    // Casca: pé escuro e fibroso, fuste claro com manchas rosadas e cinza.
    lb.prism(pts,radii,7,[0x7f644a,0x8f7458,0xd9d0bd,0xe3ddcc,0xcfc2ae,0xe6e0d0,0xddd4c2,0xe6e1d2],{cap:true,jitter:.06})
    for(let i=0;i<5;i++){
      const a=rng()*tau,t=.06+.2*rng(),y=t*H,r=.025+R*Math.pow(1-t,1.15)
      const n=vec(Math.cos(a),0,Math.sin(a)),s=vec(-n.z,0,n.x)
      const p=vec(pts[0].x,y,pts[0].z).addScaledVector(n,r+.01),len=.6+.7*rng()
      const q=p.clone().add(vec(0,-len,0)).addScaledVector(n,.06)
      lb.quad(p.clone().addScaledVector(s,-.05),p.clone().addScaledVector(s,.05),q.clone().addScaledVector(s,.03),
        q.clone().addScaledVector(s,-.03),0x8a6a4e,.1)
    }
    const greens=season==='winter'?[0x8a9c80,0x9aa78a,0x7d8f76]:[0x6f8f7c,0x86a08b,0x7a9682]
    const base=H*[.62,.66,.58][variant],n=[12,10,13][variant]
    for(let i=0;i<n;i++){
      const u=i/n,y=base+(H*.95-base)*u
      const az=az0+i*2.39996,tilt=1.15-.5*u
      const len=(1.3+1.8*(1-u))*(.75+.45*rng())
      const p=L.at(pts,y/H)
      const br=L.lowBranch(lb,rng,p,az,tilt,len,.05*(1-.5*u),0x9c8a6c,-.5)
      for(const t of [.45,.75,1]){
        const c=L.at(br,t).add(vec((rng()-.5)*.3,-.2,(rng()-.5)*.3)),r=(.32+.22*rng())*(1-.25*u)
        lb.blob(c,r,greens[(i+Math.round(t*3))%3],{squash:1.6,stretch:.8,rough:.4})
        // Folhas pendentes em volta do tufo: copa rala, de franja.
        for(let k=0;k<4;k++){
          const a=rng()*tau,q=c.clone().add(vec(Math.cos(a)*r*.8,-r*.5,Math.sin(a)*r*.8))
          lb.leaf(q,vec(Math.cos(a)*.25,-1,Math.sin(a)*.25),.5,.13,greens[k%3],{up:vec(Math.cos(a),0,Math.sin(a)),bend:.05})
        }
      }
    }
    lb.blob(pts.at(-1).clone().add(vec(0,-.4,0)),.55,greens[1],{squash:1.6,stretch:.7,rough:.25})
  },

  bananeira(lb,rng,{variant,growth,season}){
    const height=[3,2.6,3.3][variant],az0=rng()*tau
    const leaf=season==='winter'?[0x6a9a34,0x7aa23a]:[0x4f8f2e,0x67a23a]
    const pts=[]
    for(let j=0;j<=4;j++){
      const t=j/4
      pts.push(vec(Math.cos(az0)*.04*height*t*t,t*height,Math.sin(az0)*.04*height*t*t))
    }
    lb.prism(pts,pts.map((_,j)=>.16*(1.12-.4*j/4)),7,[0x5e6e34,0x6f8a3e,0x5a6a36,0x7a9444,0x6f8a3e],{cap:false})
    const top=pts.at(-1)
    lb.prism([top,top.clone().add(vec(0,height*.35,0))],[.06,.02],5,0x8cc24c)
    const leaves=[8,7,9][variant]
    for(let i=0;i<leaves;i++){
      const u=i/(leaves-1)
      bananaLeaf(lb,rng,top.clone().add(vec(0,-.04*i,0)),az0+i*2.39996,{length:height*.68*(.9+.2*rng()),width:.62,
        tilt:.5+.75*u,droop:.9+.6*u,color:leaf[i%2],rib:0x9ab858,tears:.25+.5*u,stations:4})
    }
    // Folhas secas penduradas no pseudocaule.
    for(let i=0;i<(variant===1?1:2);i++){
      bananaLeaf(lb,rng,top.clone().add(vec(0,-.2,0)),az0+1+i*2.6,{length:height*.5,width:.36,tilt:2.75,droop:-.2,
        color:0x8a6a3a,rib:0x7a5a30,tears:.7,stations:3,curl:.8})
    }
    if(growth>=.7){
      // Cacho: engaço em arco, pencas com dedos virados para cima e o coração roxo.
      const a=az0+Math.PI*.8,d=vec(Math.cos(a),0,Math.sin(a))
      const at=(o,y)=>top.clone().addScaledVector(d,o).add(vec(0,y,0))
      const stalk=[at(0,-.05),at(.3,.15),at(.58,-.1),at(.66,-.6),at(.65,-1.1),at(.64,-1.55)]
      lb.prism(stalk,stalk.map((_,j)=>.04-.02*j/5),4,0x5f7a32,{cap:false})
      const hang=stalk.slice(3),hands=[6,4,7][variant]
      const banana=season==='winter'?0x9fb03a:0x6f9e2e
      for(let k=0;k<hands;k++){
        const c=L.at(hang,k/hands*.6),size=1-.25*k/hands
        for(let f=0;f<6;f++){
          const fa=f*tau/6+k*.5,r=vec(Math.cos(fa),0,Math.sin(fa))
          const p0=c.clone().addScaledVector(r,.03)
          const p1=p0.clone().addScaledVector(r,.12*size).add(vec(0,.02,0))
          const p2=p0.clone().addScaledVector(r,.14*size).add(vec(0,.14*size,0))
          lb.prism([p0,p1,p2],[.018,.022,.01],3,banana,{cap:true,jitter:.08})
        }
      }
      const end=stalk.at(-1)
      lb.blob(end.clone().add(vec(0,-.2,0)),.09,0x6a1f3c,{squash:2.1,rough:.12})
    }
    // Filhotes: folhas inteiras, mais estreitas e erguidas.
    const pups=[[1.2,.5],[.9],[1.6,.7]][variant]
    for(const [i,s] of pups.entries()){
      const a=i*2.3+variant+.5,dd=.45+.15*i,o=vec(Math.cos(a)*dd,0,Math.sin(a)*dd)
      const t=o.clone().add(vec(0,s,0))
      lb.prism([o,t],[.07,.05],5,0x6f8a3e,{cap:false})
      const n=s>1?4:3
      for(let k=0;k<n;k++){
        const la=a+k*2.39996
        L.lowBroadLeaf(lb,rng,t,la,{length:s*.6,width:s>1?.28:.18,tilt:.55+.2*k,color:leaf[k%2],bend:.35})
      }
    }
  },

  // Ingá: copa larga, baixa e achatada em guarda-chuva vazado. Pompons
  // brancos nas primeiras chuvas; vagens verdes pendentes nas chuvas.
  inga(lb,rng,{variant,growth,season}){
    const H=[10,8.8,11.5][variant],fuste=[2.2,1.8,2.6][variant],R=H*[.6,.62,.55][variant]
    const crownY=H*.78,ry=(H-crownY)*.9
    const bark=0x7a6e5c
    const green=season==='winter'?0x4a6e30:0x3f6e2c
    const top=L.lowTrunk(lb,rng,{height:fuste,radius:.26,top:.2,sides:6,segments:2,lean:.05,wobble:.03,color:bark,flare:.2}).at(-1)
    const nb=[6,5,7][variant],clumps=[]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5,tilt=.95+.25*rng()
      const len=Math.hypot(R*.8,crownY-fuste)*(.85+.2*rng())
      const b=L.lowBranch(lb,rng,top,az,tilt,len,.13,bark,.15)
      clumps.push([b[b.length-1].clone().add(vec(0,.4,0)),R*.34])
      clumps.push([L.at(b,.55).add(vec(0,.7,0)),R*.25])
    }
    clumps.push([top.clone().add(vec(0,crownY-fuste+.4,0)),R*.36])
    for(const [c,r] of clumps){
      lb.blob(c,r,shade(green,.88+.24*rng()),{squash:ry/r*.7,rough:.35,jitter:.18})
    }
    if(growth<.7)return
    const flowers=season==='spring'||season==='peak'
    const pods=season!=='spring'
    for(const [i,[c,r]] of clumps.entries()){
      if(flowers)for(let k=0;k<2;k++){
        const a=rng()*tau
        lb.blob(c.clone().add(vec(Math.cos(a)*r*.75,ry*.4,Math.sin(a)*r*.75)),.09,0xf4f2e6,{rough:.3,jitter:.05})
      }
      if(pods&&i%2===0){
        const a=rng()*tau,q=c.clone().add(vec(Math.cos(a)*r*.55,-ry*.35,Math.sin(a)*r*.55))
        const end=q.clone().add(vec(Math.cos(a)*.12,-.7-.3*rng(),Math.sin(a)*.12))
        lb.prism([q,q.clone().lerp(end,.5).add(vec(.04,0,0)),end],[.03,.035,.012],4,0x6f8a3a,{cap:false,jitter:.06})
      }
    }
  },

  // Jaqueira: tronco grosso, domo denso verde-escuro e jacas no tronco e nos
  // galhos grossos (caulifloria).
  jaqueira(lb,rng,{variant,growth,season}){
    const H=[15,13,16.5][variant],fuste=H*[.28,.24,.3][variant],r0=[.42,.36,.48][variant]
    const crown=H-fuste,rx=H*[.36,.38,.34][variant]
    const bark=0x5e5244
    const greens=season==='winter'?[0x2a4c22,0x365826,0x22401e]:[0x2f5a26,0x244a20,0x3a6a2c]
    const pts=L.lowTrunk(lb,rng,{height:fuste,radius:r0,top:r0*.7,sides:7,segments:2,lean:.02,wobble:.015,color:bark,flare:.25})
    const top=pts[pts.length-1],nb=[5,5,6][variant],limbs=[]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5
      const b=L.lowBranch(lb,rng,L.at(pts,.85+.15*rng()),az,.6+.3*rng(),crown*.55,r0*.4,bark,.25)
      limbs.push(b)
    }
    const cy=fuste+crown*.5
    lb.blob(vec(0,cy,0),rx*.9,greens[0],{squash:crown*.5/rx,detail:1,rough:.15})
    const n=[9,8,10][variant]
    for(let i=0;i<n;i++){
      const [x,y,z]=fib(i,n)
      const c=vec(x*rx*.6,cy+y*crown*.32,z*rx*.6)
      lb.blob(c,rx*(.42+.1*rng()),greens[(i+1)%3],{squash:.85,detail:1,rough:.2})
    }
    if(growth<.7)return
    const nf=[8,6,10][variant]
    for(let i=0;i<nf;i++){
      const onTrunk=i<nf*.6
      const t=onTrunk?.3+.65*rng():.05+.25*rng()
      const c=onTrunk?L.at(pts,t):L.at(limbs[i%limbs.length],t)
      const r=onTrunk?r0*(1-.3*t):r0*.4*(1-.65*t)
      const a=i*2.39996+rng()*.4,out=vec(Math.cos(a),0,Math.sin(a))
      const p=c.clone().addScaledVector(out,r+.2).add(vec(0,-.3,0))
      lb.blob(p,.22,0x8a9a36,{squash:1.5,rough:.12,jitter:.08,dir:out.clone().multiplyScalar(.15).add(vec(0,1,0))})
    }
  }
}

function shade(color,k){
  const r=Math.min(255,((color>>16)&255)*k),g=Math.min(255,((color>>8)&255)*k),b=Math.min(255,(color&255)*k)
  return (r<<16)|(g<<8)|b
}
