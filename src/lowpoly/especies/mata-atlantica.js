import * as L from '../formas.js'
import {Vector3} from 'three'

// id -> (lb,rng,{variant,growth,season,profile})=>void. Ver src/brasil/LEIA-ME.md.
// Mata Atlântica: mesmas silhuetas da forma realista com faces chapadas.
const tau=Math.PI*2
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const flat=a=>vec(Math.cos(a),0,Math.sin(a))
function shade(color,k){
  const r=Math.min(255,((color>>16)&255)*k),g=Math.min(255,((color>>8)&255)*k),b=Math.min(255,(color&255)*k)
  return (r<<16)|(g<<8)|b
}

// Folha pinada com pínulas em losango; `hang` inclina a pínula para baixo.
function frond(lb,rng,base,az,{length,tilt,droop,pairs,pinna,ratio=.28,color,rachis,hang=.2,spread=1,segments=4}){
  const pts=L.path(base,az,tilt,length,segments,droop,rng)
  lb.prism(pts,pts.map((_,j)=>.012*length*(1-.7*j/(pts.length-1))),3,rachis??color,{cap:false})
  for(let i=1;i<=pairs;i++){
    const t=.1+.88*i/pairs,p=L.at(pts,t)
    const d=L.at(pts,Math.min(1,t+.05)).sub(L.at(pts,Math.max(0,t-.05))).normalize()
    const side=vec(-d.z,0,d.x).normalize()
    const len=pinna*Math.sin(Math.PI*(.14+.8*t))
    for(const s of [-1,1]){
      const ld=side.clone().multiplyScalar(s*spread).addScaledVector(d,.35).add(vec(0,-hang,0)).normalize()
      lb.leaf(p,ld,len,len*ratio,color,{bend:.08})
    }
  }
  return pts
}

// Folha palmada peltada: lobos em losango caídos como guarda-chuva.
function palmate(lb,rng,c,{lobes=7,radius,color,droop=.5}){
  const a0=rng()*tau
  for(let k=0;k<lobes;k++){
    const a=a0+k*tau/lobes
    lb.leaf(c,flat(a).add(vec(0,-droop,0)).normalize(),radius*(.85+.25*rng()),radius*.5,color,{bend:.12,fold:.2})
  }
}

export const lowpoly={
  bromeliaTanque(lb,rng,{variant,growth,season}){
    const size=[1,.85,1.12][variant]
    const leaf=season==='winter'?0x7a9150:0x6c9450
    // Vaso: folhas largas em calha, as de dentro quase em pé.
    const rings=[[.4,.8,.17,9,leaf],[.32,1.08,.16,7,leaf],[.2,1.32,.13,5,0x86a45a]]
    for(const [r,[len,up,w,n,c]] of rings.entries())for(let i=0;i<n+variant;i++){
      const az=i*tau/(n+variant)+r*.5+rng()*.2,k=size*(.85+.3*rng())
      lb.leaf(vec(0,.02+r*.015,0),flat(az).multiplyScalar(Math.cos(up)).add(vec(0,Math.sin(up),0)),len*k,w*size,c,{bend:.3-r*.1,fold:.4})
    }
    if(growth<.7)return
    // Haste rosa e panícula em cone de brácteas rosas com pontas azuis.
    const top=[.68,.58,.76][variant]
    const head=vec(0,top*.72,0)
    lb.prism([vec(0,.04,0),head],[.016,.012],4,0xe7a3bd,{cap:false})
    for(let i=0;i<3;i++)lb.leaf(vec(0,top*(.3+.14*i),0),flat(i*2.4).add(vec(0,1.6,0)).normalize(),.1,.05,0xe2558f)
    lb.cone(head,vec(0,top*1.02,0),.05,5,0xe2558f)
    const n=7+variant
    for(let i=0;i<n;i++){
      const t=i/n,az=i*2.39996,y=head.y+t*top*.26,reach=.09*(1-t*.6)
      const c=vec(0,y,0),d=flat(az).add(vec(0,.6,0)).normalize()
      const tip=lb.leaf(c,d,reach*1.2,.065,i%2?0xd04a80:0xe2558f,{bend:.05})
      if(i%2)lb.blob(tip,.012,0x4054c8,{rough:.1,jitter:.05})
    }
  },


  samambaiacu(lb,rng,{variant,season}){
    const H=[4,3.2,5][variant],caudex=H-.9
    const pts=L.lowTrunk(lb,rng,{height:caudex,radius:.21,top:.18,sides:7,segments:4,lean:.04*variant,color:0x5a3f2a,wobble:.025,flare:.4})
    const top=pts[pts.length-1]
    const green=season==='winter'?0x5f8a3e:0x4f8a3a
    for(let i=0;i<[5,4,7][variant];i++){
      const az=i*tau/5+rng()*.4
      frond(lb,rng,top.clone().add(vec(0,-.1,0)),az,{length:1.3+.4*rng(),tilt:2.6+.2*rng(),droop:.2,pairs:5,pinna:.22,
        ratio:.3,color:0x8a6a3e,rachis:0x7a5a34,hang:.6,segments:2})
    }
    const n=[16,13,18][variant]
    for(let i=0;i<n;i++){
      const az=i*2.39996+rng()*.3,tilt=.3+1.05*(i/n)+rng()*.12
      frond(lb,rng,top,az,{length:(2.2+.5*rng())*(variant===1?.85:1),tilt,droop:1.15,pairs:10,pinna:.6,ratio:.42,
        color:green,rachis:0x6b6a35,hang:.12,spread:1.2})
    }
    lb.blob(top.clone().add(vec(0,.08,0)),.13,0x9a7a45,{squash:.7,rough:.3})
  },

  palmitoJucara(lb,rng,{variant,growth}){
    const H=[10,8.6,11.4][variant],stem=H*.8
    const pts=L.lowTrunk(lb,rng,{height:stem,radius:.085,top:.07,sides:6,segments:4,lean:.015+.02*variant,color:0x8f9384,wobble:.012})
    const top=pts[pts.length-1],crown=top.clone().add(vec(0,H*.11,0))
    lb.prism([top,crown],[.1,.075],6,0x7a9a4e,{cap:false})
    const n=[10,8,11][variant]
    for(let i=0;i<n;i++){
      const az=i*2.39996+rng()*.3,tilt=.2+1.25*(i/n)+rng()*.12
      frond(lb,rng,crown,az,{length:2.5+.4*rng(),tilt,droop:1.2,pairs:12,pinna:.7,ratio:.09,color:0x4f7f3a,rachis:0x7a8a4a,
        hang:1.6,spread:.9})
    }
    if(growth<.7)return
    for(let c=0;c<2;c++){
      const az=rng()*tau+c*Math.PI,d=flat(az)
      const base=top.clone().add(vec(d.x*.09,-.05-.15*c,d.z*.09))
      const axis=base.clone().add(vec(d.x*.3,-.08,d.z*.3))
      lb.prism([base,axis],[.02,.012],4,0xb07a40,{cap:false})
      for(let r=0;r<6;r++){
        const e=flat(az+(rng()-.5)*2),s=axis.clone().lerp(base,r/12)
        const end=s.clone().add(vec(e.x*.15,-.5,e.z*.15))
        lb.prism([s,end],[.006,.004],3,0xb07a40,{cap:false})
        for(let k=0;k<3;k++)lb.blob(s.clone().lerp(end,.35+.3*k),.03,0x3a1d3e,{rough:.1,jitter:.08})
      }
    }
  },

  quaresmeira(lb,rng,{variant,growth,season}){
    const H=[9,7.6,10.4][variant],stem=H*.3
    const pts=L.lowTrunk(lb,rng,{height:stem,radius:.17,top:.13,sides:6,segments:2,color:0x6b5a48,lean:.03})
    const top=pts[pts.length-1]
    const rx=H*[.42,.38,.36][variant],ry=H*.33
    const center=top.clone().add(vec(0,ry*.95,0))
    const bloom=growth>=.7&&(season==='autumn'||season==='peak')
    const green=season==='winter'?0x4a7038:0x3f6b35
    for(let i=0;i<6;i++){
      const az=i*tau/6+rng()*.5
      L.lowBranch(lb,rng,top,az,.5+.3*rng(),Math.hypot(rx,ry)*.45,.08,0x6b5a48,.25)
    }
    lb.blob(center,rx*.82,green,{squash:ry/rx,detail:1,rough:.15})
    const n=16
    for(let k=0;k<n;k++){
      const az=k*2.39996,y=Math.min(1,-.4+1.4*(k/n)),r=Math.sqrt(1-y*y)
      const p=center.clone().add(vec(Math.cos(az)*r*rx*.82,y*ry*.82,Math.sin(az)*r*rx*.82))
      const purple=bloom&&y>-.25&&rng()<.8
      lb.blob(p,rx*(.3+.08*rng()),purple?(rng()<.5?0x7d3fa6:0x8e4cb8):green,{squash:.8,rough:.3})
    }
  },

  embauba(lb,rng,{variant,season}){
    // Tronco claro com anéis finos e escuros (cicatrizes das estípulas).
    const H=[9,7.6,10.8][variant],stem=H*.74,rings=11
    const lean=flat(rng()*tau),pts=[vec()],cols=[]
    const at=y=>{const t=y/stem,off=(.03+.02*variant)*stem*t*t;return vec(lean.x*off,y,lean.z*off)}
    for(let k=1;k<=rings;k++){
      const y=stem*k/rings
      pts.push(at(y-.07),at(y))
      cols.push(0xcbc7b6,0x8f8a7c)
    }
    lb.prism(pts,pts.map(p=>.14-.07*p.y/stem),6,[0xcbc7b6,...cols],{cap:true,jitter:.03})
    const tips=[pts[pts.length-1]]
    const arms=[4,3,5][variant]
    for(let i=0;i<arms;i++){
      const az=i*tau/arms+rng()*.6,s=L.at(pts,.68+.22*rng())
      const p=L.path(s,az,1.25,H*(.22+.06*rng()),3,-1.05,rng)
      lb.prism(p,p.map((_,j)=>.07*(1-.5*j/p.length)),5,0xc0bcab,{cap:true})
      tips.push(p[p.length-1])
    }
    const green=season==='winter'?0x8f9a78:0x7f9478
    for(const tip of tips){
      for(let k=0;k<6;k++){
        const az=k*tau/6+rng()*.4
        const pet=L.path(tip,az,.6+.7*rng(),.6,2,.2,rng)
        lb.prism(pet,[.014,.012,.01],3,0x9a8a5c,{cap:false})
        const silver=rng()<.42
        palmate(lb,rng,pet[2],{lobes:7,radius:.42,color:silver?0xd0d6cc:green,droop:silver?.15:.45})
      }
      lb.leaf(tip,vec(0,1,0),.3,.08,0xd0d6cc,{up:vec(1,0,0)})
    }
  },

  araucaria(lb,rng,{variant}){
    const young=variant===2,H=[18,15.5,10][variant]
    const pts=L.lowTrunk(lb,rng,{height:H*.97,radius:young?.2:.36,top:young?.05:.13,sides:7,segments:4,color:0x6e5544,wobble:.008,lean:.01})
    const sprig=0x355a31,dark=0x2f4d2c
    const tufts=(p,from,count,len)=>{
      for(let k=0;k<count;k++){
        const t=from+(1-from)*(k+.5)/count,s=L.at(p,t)
        const d=L.at(p,Math.min(1,t+.05)).sub(L.at(p,Math.max(0,t-.05)))
        const az=Math.atan2(d.z,d.x)+(k%2?.7:-.7)
        const end=s.clone().addScaledVector(L.dir(az,.45+.35*rng()),len*(.75+.4*rng()))
        lb.prism([s,end],[.09,.05],4,k%2?sprig:dark,{cap:true})
      }
      const e=p[p.length-1]
      lb.cone(e,e.clone().add(vec(0,len*.7,0)),.11,4,sprig)
    }
    if(young){
      for(let w=0;w<8;w++){
        const t=w/8,y=1.4+t*(H*.92-1.4),s=L.at(pts,y/(H*.97)),len=3.2*(1-t)+.5
        for(let i=0;i<5;i++){
          const az=i*tau/5+w*.7+rng()*.3
          const p=L.path(s,az,1.4+.1*(1-t),len,3,-.35,rng)
          lb.prism(p,[.06,.045,.03,.02],4,0x6e5544,{cap:false})
          tufts(p,.35,Math.max(2,Math.round(len*1.6)),.65)
        }
      }
      const a=pts[pts.length-1]
      lb.cone(a,a.clone().add(vec(0,.7,0)),.1,4,sprig)
      return
    }
    // Copa em taça: verticilos de baixo longos e quase horizontais.
    const base=H*.72
    for(let w=0;w<7;w++){
      const t=w/6,y=base+t*(H*.93-base),s=L.at(pts,y/(H*.97))
      const len=H*(.39-.31*t)*(.9+.15*rng()),n=w===6?4:5
      for(let i=0;i<n;i++){
        const az=i*tau/n+w*1.1+rng()*.4
        const p=L.path(s,az,1.75-.3*t,len,4,-1.3+.6*t,rng)
        lb.prism(p,p.map((_,j)=>.12*(1-.65*j/(p.length-1))),4,0x6e5544,{cap:false})
        tufts(p,.5,5,.85)
      }
    }
  },

  begonia(lb,rng,{variant,growth,season}){
    const H=[.45,.36,.54][variant]
    const leaf=season==='winter'?0x4a7038:0x3b6a34
    const stems=4+variant
    for(let s=0;s<stems;s++){
      const az=s*2.39996+rng()*.5,d=flat(az)
      const p=L.path(d.clone().multiplyScalar(.03),az,.2+.15*rng(),H*(.55+.25*rng()),2,-.05,rng)
      lb.prism(p,[.012,.009,.006],4,0xa4533f,{cap:true})
      for(let k=0;k<3;k++){
        const node=L.at(p,.35+.3*k),la=az+(k%2?1.2:-1.2)+(rng()-.5)*.5,side=k%2?1:-1
        const len=H*(.42+.12*rng())*(1-.15*k)
        const ld=flat(la).add(vec(0,-.12,0)).normalize()
        lb.leaf(node,ld,len,len*.85,leaf,{bend:.1,fold:.1})
        lb.leaf(node.clone().add(vec(0,.004,0)),flat(la-side*.7).add(vec(0,-.05,0)).normalize(),len*.55,len*.6,k===1?0x5a3a3a:leaf,{bend:.05})
      }
      if(growth>=.7&&s<2+variant){
        const top=p[p.length-1],pd=top.clone().add(vec(d.x*.05,.08,d.z*.05))
        lb.prism([top,pd],[.004,.003],3,0xa4533f,{cap:false})
        for(let f=0;f<5;f++){
          const e=flat(f*2.39996)
          lb.blob(pd.clone().add(vec(e.x*.035,(rng()-.5)*.03,e.z*.035)),.02,0xf27aa4,{squash:.6,rough:.1,jitter:.06})
        }
      }
    }
  },

  // Helicônia-ereta: folhas como a pendente, cacho em pé com brácteas em dístico.
  heliconiaEreta(lb,rng,{variant,growth,season}){
    const H=[2.4,2.1,2.7][variant]
    const leaf=season==='winter'?0x55803a:0x3f7a35
    const shoots=4+variant,tops=[]
    for(let s=0;s<shoots;s++){
      const az=s*2.39996+rng()*.4,r=.06+.12*rng(),d=flat(az)
      const base=d.clone().multiplyScalar(r),sh=H*(.4+.14*rng())
      const top=base.clone().add(vec(d.x*sh*.06,sh,d.z*sh*.06))
      lb.prism([base,top],[.035,.024],5,0x58783a,{cap:false})
      tops.push({top,az})
      for(let k=0;k<3;k++){
        const la=az+k*2.3+(rng()-.5)*.6
        const pet=L.path(top,la,.2+.15*k,H*.12,1)
        lb.prism(pet,[.014,.012],3,0x58783a,{cap:false})
        const len=H*(.46+.1*rng())*(1-k*.12)
        lb.leaf(pet[1],flat(la).multiplyScalar(.55).add(vec(0,.85,0)).normalize(),len*.95,len*.26,leaf,{bend:.22,fold:.12})
      }
    }
    if(growth<.7)return
    for(let f=0;f<[2,1,3][variant];f++){
      const {top,az}=tops[f%tops.length],plane=az+1.3+rng()*.6,side=flat(plane),lean=flat(az)
      const p0=top.clone().add(vec(lean.x*.04,H*.3,lean.z*.04))
      lb.prism([top,p0],[.02,.014],4,0x58783a,{cap:false})
      const n=[7,6,8][variant],Lr=[.4,.32,.46][variant],pts=[p0]
      for(let k=1;k<=n;k++){const z=(k%2?1:-1)*.018;pts.push(p0.clone().add(vec(side.x*z,Lr*k/n,side.z*z)))}
      lb.prism(pts,pts.map(()=>.012),3,0xc4221a,{cap:false})
      for(let k=1;k<=n;k++){
        const t=k/n,s=k%2?1:-1,span=.1*(1-.45*t)+.03
        const dir=side.clone().multiplyScalar(s).add(vec(0,1.25,0)).normalize()
        const len=span*1.6
        lb.leaf(pts[k],dir,len,.07*(1-.35*t),0xd8271c,{up:lean,fold:.3,bend:0})
        lb.leaf(pts[k].clone().addScaledVector(dir,len*.8),dir,len*.3,.05*(1-.35*t),0xe8b23a,{up:lean,fold:.3,bend:0})
      }
    }
  },

  // Erva-mate: arvoreta de copa densa e oblonga, verde-escura.
  ervaMate(lb,rng,{variant,growth,season}){
    const H=[8,6.8,9.2][variant],stem=H*[.3,.26,.34][variant]
    const pts=L.lowTrunk(lb,rng,{height:stem,radius:.15,top:.11,sides:6,segments:2,lean:.03,wobble:.03,color:0x8a8274})
    const top=pts[pts.length-1]
    const rx=H*[.24,.27,.22][variant],ry=(H-stem)*.48,center=top.clone().add(vec(0,ry*.95,0))
    const green=season==='winter'?0x3a5e30:0x2f5a2c
    for(let i=0;i<5;i++)L.lowBranch(lb,rng,top,i*tau/5+rng()*.5,.35+.3*rng(),ry*1.05,.06,0x8a8274,.2)
    lb.blob(center,rx*.85,shade(green,.85),{squash:ry/rx,detail:1,rough:.15})
    const n=14
    for(let k=0;k<n;k++){
      const az=k*2.39996,y=Math.min(1,-.5+1.45*(k/n)),r=Math.sqrt(1-y*y)
      const p=center.clone().add(vec(Math.cos(az)*r*rx*.8,y*ry*.82,Math.sin(az)*r*rx*.8))
      lb.blob(p,rx*(.34+.08*rng()),shade(green,.9+.25*rng()),{squash:.9,rough:.3,jitter:.15})
    }
    if(growth<.7)return
    for(let k=0;k<10;k++){
      const az=k*2.39996+.5,y=-.3+.9*rng(),r=Math.sqrt(1-y*y)
      const p=center.clone().add(vec(Math.cos(az)*r*rx*1.05,y*ry,Math.sin(az)*r*rx*1.05))
      for(let f=0;f<3;f++)lb.blob(p.clone().add(vec((rng()-.5)*.08,-.035*f,(rng()-.5)*.08)),.04,0x7a1e2e,{rough:.1,jitter:.05})
    }
  },

  // Imbuia: tronco grosso e torto, copa larga e irregular de bolotas escuras.
  imbuia(lb,rng,{variant,season}){
    const H=[18,15.5,20][variant],fuste=H*[.36,.32,.4][variant],r0=[.55,.48,.62][variant]
    const bark=0x5a4a3c
    const pts=L.lowTrunk(lb,rng,{height:fuste,radius:r0,top:r0*.7,sides:7,segments:4,lean:.05,wobble:.035,color:bark,flare:.3})
    const top=pts[pts.length-1],crown=H-fuste,R=H*[.32,.3,.3][variant]
    const green=season==='winter'?0x3e5a30:0x34552c
    const nb=[5,4,6][variant]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.7,tilt=.55+.35*rng(),len=Math.hypot(R*.8,crown*.4)*(.8+.3*rng())
      const b=L.lowBranch(lb,rng,L.at(pts,.85+.15*rng()),az,tilt,len,r0*.4,bark,.35)
      lb.blob(b[b.length-1].clone().add(vec(0,crown*.1,0)),R*(.36+.1*rng()),shade(green,.85+.25*rng()),{squash:.7,rough:.35,jitter:.15})
      const sb=L.lowBranch(lb,rng,L.at(b,.5),az+(rng()<.5?-1:1)*(.7+.4*rng()),tilt+.15,len*.55,r0*.16,bark,.25)
      lb.blob(sb[sb.length-1].clone().add(vec(0,crown*.06,0)),R*.28,shade(green,.8+.25*rng()),{squash:.75,rough:.35,jitter:.15})
    }
    lb.blob(top.clone().add(vec(0,crown*.55,0)),R*.55,green,{squash:.6,rough:.3,detail:1,jitter:.15})
  },

  // Pinheiro-bravo: ramos curtos em espiral e copa densa de cônica a redonda.
  pinheiroBravo(lb,rng,{variant,season}){
    const H=[12,10,13.5][variant],wide=[1,.82,1.12][variant]
    const pts=L.lowTrunk(lb,rng,{height:H*.94,radius:[.24,.2,.27][variant],top:.04,sides:6,segments:4,color:0x6a5444,wobble:.012,lean:.015})
    const dark=season==='winter'?0x2a4430:0x223c26,mid=season==='winter'?0x38563a:0x2e4f30
    for(let i=0;i<12;i++){
      const t=i/12,y=H*(.24+.64*t),s=L.at(pts,y/(H*.94))
      const len=(H*.28*wide*Math.pow(1-t,.85)+.4)*(.85+.25*rng())
      const p=L.path(s,i*2.39996,1.3,len,2,-.3,rng)
      lb.prism(p,[.06,.04,.02],4,0x6a5444,{cap:false})
      lb.blob(p[2],.35+.25*(1-t),shade(mid,.9+.2*rng()),{squash:.6,rough:.35,jitter:.15})
    }
    for(const [y,rx,ry] of [[.42,.26,.2],[.62,.2,.17],[.8,.12,.13]]){
      lb.blob(L.at(pts,y/.94),H*rx*wide,dark,{squash:ry/(rx*wide),detail:1,rough:.2,jitter:.12})
    }
    const a=pts[pts.length-1]
    lb.cone(a,a.clone().add(vec(0,.6,0)),.12,4,mid)
  },

  // Jequitibá-rosa: emergente de fuste alto e copa em guarda-chuva. Na seca
  // fica só a fração dryLeaves das bolotas de folha (semidecíduo).
  jequitibaRosa(lb,rng,{variant,growth,season,profile}){
    const H=[35,32,38][variant],fuste=H*[.64,.6,.66][variant],r0=[1.1,.95,1.25][variant]
    const bark=0x7a6656,wood=0x7a5a3a
    const pts=L.lowTrunk(lb,rng,{height:fuste,radius:r0,top:r0*.55,sides:7,segments:3,wobble:.004,color:bark,flare:.45})
    const top=pts[pts.length-1],R=H*[.32,.3,.34][variant],crown=H-fuste
    const dry=season==='winter',keep=profile?.dryLeaves??.45
    const green=dry?0x5a7034:0x4a6e2e
    const nb=[6,6,7][variant],clumps=[]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5,tilt=1+.2*rng(),len=R/Math.sin(tilt)*(.85+.25*rng())
      const b=L.lowBranch(lb,rng,L.at(pts,.93+.07*rng()),az,tilt,len,r0*.35,bark,.25)
      clumps.push({c:b[b.length-1].clone().add(vec(0,crown*.12,0)),r:R*.34})
      const sb=L.lowBranch(lb,rng,L.at(b,.5),az+(rng()-.5)*1.4,tilt-.3,len*.5,r0*.14,bark,.2)
      clumps.push({c:sb[sb.length-1].clone().add(vec(0,crown*.1,0)),r:R*.28})
    }
    clumps.push({c:top.clone().add(vec(0,crown*.58,0)),r:R*.55,big:true})
    for(const {c,r,big} of clumps){
      if(dry&&rng()>keep)continue
      const col=dry&&rng()<.35?0xb8a040:shade(green,.88+.22*rng())
      lb.blob(c,r,col,{squash:big?.45:.4,rough:.3,detail:big?1:0,jitter:.15})
    }
    if(growth<.7)return
    // Pixídios lenhosos ("cachimbo de macaco") pendurados sob a copa.
    for(let f=0;f<8;f++){
      const {c,r}=clumps[f%clumps.length]
      const p=c.clone().add(vec((rng()-.5)*r*.6,-crown*.2,(rng()-.5)*r*.6))
      lb.prism([p,p.clone().add(vec(0,-.3,0))],[.06,.12],5,wood,{cap:false})
    }
  },

  // Cedro-rosa: caducifólio de copa aberta; na seca só galhos e cápsulas
  // lenhosas abertas em estrela.
  cedro(lb,rng,{variant,growth,season}){
    const H=[25,22,27][variant],fuste=H*[.55,.5,.58][variant],r0=[.7,.6,.78][variant]
    const bark=0x7a6a5a,caps=0x6a4a2e
    const pts=L.lowTrunk(lb,rng,{height:fuste,radius:r0,top:r0*.6,sides:7,segments:3,lean:.015,wobble:.008,color:bark,flare:.25})
    const top=pts[pts.length-1],R=H*[.3,.28,.32][variant],crown=H-fuste
    const bare=season==='winter',green=0x4f7a32
    const nb=[5,5,6][variant],tips=[]
    L.lowBranch(lb,rng,top,rng()*tau,.15,crown*.5,r0*.3,bark,0)
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.6,tilt=.8+.25*rng(),len=R/Math.sin(tilt)*(.85+.2*rng())
      const b=L.lowBranch(lb,rng,L.at(pts,.9+.1*rng()),az,tilt,len,r0*.32,bark,.3)
      tips.push(b[b.length-1],L.at(b,.6))
      const sb=L.lowBranch(lb,rng,L.at(b,.45),az+(rng()<.5?-1:1)*(.6+.4*rng()),tilt-.2,len*.45,r0*.1,bark,.2)
      tips.push(sb[sb.length-1])
    }
    tips.push(top.clone().add(vec(0,crown*.62,0)))
    for(const [i,c] of tips.entries()){
      const cc=c.clone().add(vec(0,crown*.06,0))
      if(!bare){
        lb.blob(cc,R*.2,shade(green,.85+.25*rng()),{squash:.6,rough:.35,jitter:.15})
        // Folhas compostas pinadas grandes saindo do tufo.
        for(let k=0;k<2;k++)frond(lb,rng,cc,rng()*tau,{length:1.6,tilt:1.25,droop:.3,pairs:3,pinna:.35,ratio:.32,color:shade(green,1.08),
          rachis:0x6a6a34,hang:.15,segments:2})
      }
      if(growth>=.7&&i%2===0){
        const p=cc.clone().add(vec((rng()-.5)*R*.3,-crown*.08,(rng()-.5)*R*.3))
        lb.blob(p,.09,caps,{squash:1.5,rough:.1})
        if(bare)for(let v=0;v<5;v++)lb.leaf(p.clone().add(vec(0,-.1,0)),L.dir(v*tau/5,2.1),.14,.06,caps,{bend:0})
      }
    }
  }
}
