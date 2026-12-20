import {Vector3} from 'three'

// Formas low poly compartilhadas. Recebem o construtor `lb` (lowBuilder) e
// um `rng` semeado. Mantêm a mesma silhueta das formas realistas com poucas
// faces: troncos de 5 a 7 lados, copas de bolotas, folhas em losango.

const tau=Math.PI*2
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
export const dir=(az,tilt)=>vec(Math.cos(az)*Math.sin(tilt),Math.cos(tilt),Math.sin(az)*Math.sin(tilt))

// Caminho curvo de `base` com azimute e inclinação a partir da vertical.
export function path(base,az,tilt,length,segments=3,bend=0,rng=null){
  const pts=[base.clone()]
  let a=tilt
  for(let i=1;i<=segments;i++){
    a+=bend/segments+(rng?(rng()-.5)*.1:0)
    pts.push(pts[i-1].clone().addScaledVector(dir(az,a),length/segments))
  }
  return pts
}

export function at(pts,t){
  const u=Math.max(0,Math.min(1,t))*(pts.length-1),i=Math.min(pts.length-2,Math.floor(u))
  return pts[i].clone().lerp(pts[i+1],u-i)
}

// Tronco cônico levemente torto. Retorna o caminho.
export function lowTrunk(lb,rng,{height,radius,top=radius*.5,sides=6,segments=4,lean=0,az=rng()*tau,color,wobble=.04,flare=0}){
  const pts=[]
  for(let j=0;j<=segments;j++){
    const t=j/segments,d=vec(Math.cos(az),0,Math.sin(az))
    const off=lean*t*height+Math.sin(t*4.7+az)*wobble*height*t
    pts.push(vec(d.x*off,t*height,d.z*off))
  }
  lb.prism(pts,pts.map((_,j)=>{
    const t=j/segments
    return radius+(top-radius)*t+(flare&&j===0?flare*radius:0)
  }),sides,color,{cap:true})
  return pts
}

export function lowBranch(lb,rng,base,az,tilt,length,radius,color,bend=.3){
  const pts=path(base,az,tilt,length,2,bend,rng)
  lb.prism(pts,[radius,radius*.7,radius*.35],4,color,{cap:true})
  return pts
}

// Copa: galhos curtos e bolotas facetadas nas pontas. shape: round,
// umbrella (guarda-chuva, acácias e ipês), tall (eucalipto), open.
export function lowCanopy(lb,rng,top,{radius,height,blobs=5,color,bark,flowers=null,flowerShare=0,fruit=null,
  fruitSize=.06,fruitCount=0,shape='round',bare=false,detail=0}){
  const tips=[]
  for(let i=0;i<blobs;i++){
    const az=i*tau/blobs+rng()*.5
    const tilt=shape==='umbrella'?1.1+rng()*.2:shape==='tall'?.3+rng()*.25:shape==='open'?.85+rng()*.3:.65+rng()*.35
    const len=Math.hypot(radius,height*.5)*(.65+.3*rng())
    const pts=lowBranch(lb,rng,top,az,tilt,len,Math.max(.02,radius*.05),bark,shape==='umbrella'?.4:.2)
    tips.push(pts[pts.length-1])
  }
  if(bare)return tips
  const squash=shape==='umbrella'?.45:shape==='tall'?1.3:.75
  for(const tip of tips){
    const r=radius*(.42+.18*rng())
    const c=flowers&&rng()<flowerShare?flowers:color
    lb.blob(tip.clone().add(vec(0,r*.2,0)),r,c,{squash,detail,rough:.25})
  }
  // Bolota central fecha a copa vista de cima.
  lb.blob(top.clone().add(vec(0,height*.35,0)),radius*.55,flowers&&flowerShare>.6?flowers:color,{squash,detail,rough:.2})
  if(fruit)for(let k=0;k<fruitCount;k++){
    const tip=tips[k%tips.length],r=radius*.45
    const p=tip.clone().add(vec((rng()-.5)*r,(rng()-.7)*r*squash,(rng()-.5)*r))
    lb.blob(p,fruitSize,fruit,{rough:.1})
  }
  return tips
}

// Folha pinada de palmeira: ráquis arqueada + folíolos em losango.
export function lowFrond(lb,rng,base,az,{length,tilt=.9,droop=1.1,pairs=6,leaflet=.4,width=.08,color,rachis}){
  const pts=path(base,az,tilt,length,4,droop,rng)
  lb.prism(pts,pts.map((_,j)=>.02*length*(1-.7*j/(pts.length-1))),3,rachis??color,{cap:false})
  for(let i=1;i<=pairs;i++){
    const t=.15+.85*i/pairs,p=at(pts,t)
    const d=at(pts,Math.min(1,t+.05)).sub(at(pts,Math.max(0,t-.05))).normalize()
    const side=vec(-d.z,0,d.x).normalize()
    const len=leaflet*Math.sin(Math.PI*(.2+.75*t))
    for(const s of [-1,1]){
      const ld=side.clone().multiplyScalar(s).addScaledVector(d,.5).add(vec(0,-.25,0)).normalize()
      lb.leaf(p,ld,len,width,color,{bend:.1})
    }
  }
  return pts
}

// Folha em leque.
export function lowFan(lb,rng,base,az,{length,tilt=.7,petiole=.55,segments=7,radius=.5,color,stalk}){
  const pts=path(base,az,tilt,length*petiole,2,.1,rng)
  lb.prism(pts,pts.map(()=>.015*length),3,stalk??color,{cap:false})
  const tip=pts[pts.length-1]
  for(let i=0;i<segments;i++){
    const s=(i/(segments-1)-.5)*2.4
    lb.leaf(tip,dir(az+s,1.15),radius*length,radius*length*.28,color,{bend:.15})
  }
}

export function lowPalm(lb,rng,{height,radius=.16,crown=9,frondLength=2.6,pairs=6,leaflet=.6,width=.1,bark,leaf,rachis,
  fan=false,droop=1.1,lean=.04,clustered=0,fruit=null,fruitSize=.05,shaft=null}){
  const stems=[]
  for(let s=0;s<=clustered;s++){
    const k=s?(.55+.4*rng()):1,az=rng()*tau
    const pts=lowTrunk(lb,rng,{height:height*k,radius:radius*(s?.8:1),top:radius*.8,sides:6,segments:5,lean:lean+(s?.08:0),az,color:bark,wobble:.015})
    stems.push(pts)
    let top=pts[pts.length-1]
    if(shaft){
      const up=top.clone().add(vec(0,height*.09,0))
      lb.prism([top,up],[radius*.9,radius*.7],6,shaft)
      top=up
    }
    const n=Math.round(crown*(s?.7:1))
    for(let i=0;i<n;i++){
      const a=i*2.39996+rng()*.3,tilt=.3+1.15*(i/n)+rng()*.15
      if(fan)lowFan(lb,rng,top,a,{length:frondLength*k,tilt,color:leaf,stalk:rachis})
      else lowFrond(lb,rng,top,a,{length:frondLength*k*(.85+.3*rng()),tilt,droop,pairs,leaflet:leaflet*k,width,color:leaf,rachis})
    }
    if(fruit)for(let c=0;c<3;c++){
      const a=rng()*tau,p=top.clone().add(vec(Math.cos(a)*radius*1.8,-.2-.1*c,Math.sin(a)*radius*1.8))
      for(let f=0;f<5;f++)lb.blob(p.clone().add(vec((rng()-.5)*.2,-rng()*.25,(rng()-.5)*.2)),fruitSize,fruit,{rough:.1})
    }
  }
  return stems
}

// Coluna de cacto com costelas (prisma de `ribs` lados com aresta viva).
export function lowColumn(lb,rng,base,{height,radius,ribs=6,az=0,tilt=0,turn=0,color,segments=5,tip=null}){
  const pts=[base.clone()]
  for(let j=1;j<=segments;j++){
    const t=j/segments,a=tilt*(1-Math.min(1,t*1.8))+turn*t
    pts.push(pts[j-1].clone().addScaledVector(dir(az,a),height/segments))
  }
  lb.prism(pts,pts.map((_,j)=>radius*(1-.2*(j/segments)**2)),ribs,color,{cap:true,twist:0,jitter:.06})
  if(tip)lb.blob(pts[pts.length-1],radius*.45,tip,{squash:.6,rough:.1})
  return pts
}

// Roseta de folhas longas em losango.
export function lowRosette(lb,rng,{count=12,length=.5,width=.08,rise=.6,color,center=vec(),rings=2,bend=.2,tipColor=null}){
  for(let r=0;r<rings;r++){
    const n=Math.round(count/rings),k=1-r*.25
    for(let i=0;i<n;i++){
      const az=i*tau/n+r*.45+rng()*.2
      const tilt=Math.PI/2-rise*(1+r*.35)
      const tip=lb.leaf(center.clone().add(vec(0,r*.01,0)),dir(az,tilt),length*k*(.85+.3*rng()),width*k,color,{bend})
      if(tipColor&&r===0&&i%2===0)lb.tri(tip,tip.clone().add(vec(0,.02,0)),tip.clone().add(vec(.015,0,0)),tipColor)
    }
  }
}

// Touceira de capim: lâminas finas em leque.
export function lowTussock(lb,rng,{count=14,height=.8,width=.03,spread=.5,color,dry=null,dryShare=0,center=vec(),heads=0,headColor=null}){
  for(let i=0;i<count;i++){
    const az=rng()*tau,tilt=spread*(.3+.7*rng())
    const c=dry&&rng()<dryShare?dry:color
    lb.blade(center,dir(az,tilt),height*(.6+.45*rng()),width,c,{droop:.3})
  }
  for(let i=0;i<heads;i++){
    const az=rng()*tau,top=center.clone().add(vec(Math.cos(az)*.08,height*(1.05+.25*rng()),Math.sin(az)*.08))
    lb.prism([center.clone(),top],[.006,.004],3,headColor??color,{cap:false})
    lb.leaf(top,dir(az,.25),.12,.03,headColor??color,{bend:.3})
  }
}

// Folha larga com pecíolo (bananeira, helicônia, mamoeiro, taioba).
export function lowBroadLeaf(lb,rng,base,az,{length,width,tilt=1,petiole=0,color,stalk=color,bend=.25,torn=false}){
  let start=base
  if(petiole>0){
    const pts=path(base,az,.5,petiole,2,.15,rng)
    lb.prism(pts,pts.map(()=>width*.05),3,stalk,{cap:false})
    start=pts[pts.length-1]
  }
  if(!torn)return lb.leaf(start,dir(az,tilt),length,width,color,{bend})
  for(let s=0;s<3;s++){
    const p=start.clone().addScaledVector(dir(az,tilt),length*s*.3)
    lb.leaf(p,dir(az+(s%2?.1:-.1),tilt+.1*s),length*.45,width,color,{bend:bend*1.2})
  }
}
