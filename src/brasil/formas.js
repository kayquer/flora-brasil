// Formas compartilhadas da flora brasileira para o construtor realista
// (plantBuilder de plants.js). Cada função recebe o construtor `b`, os
// helpers `h` ({vec,direction,across,step,paint,leaf,grain,flower,pod,awn,pi,turn})
// e um gerador `rng` já semeado. Coordenadas em metros, raiz em (0,0,0), +Y acima.
//
// Níveis de detalhe: 0 = longe (sempre desenhado), 1 = médio, 2 = perto.
// Coloque a silhueta no nível 0 e acrescente detalhe nos níveis 1 e 2.
// Órgãos (paint(...,kind)): 0 caule/tronco, 1 folha, 2 cabeça/espiga,
// 3 flor, 4 fruto, 5 arista, 6 palha, 7 grão, 8 sabugo, 9 folha alta.
// `birth` controla quando o órgão aparece no crescimento (-.2 = sempre).

const tau=Math.PI*2
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))

// Ponto ao longo de um caminho poligonal, t em [0,1].
export function along(path,t){
  const u=clamp(t,0,1)*(path.length-1),i=Math.min(path.length-2,Math.floor(u))
  return path[i].clone().lerp(path[i+1],u-i)
}

export function tangent(path,t){
  const u=clamp(t,0,1)*(path.length-1),i=Math.min(path.length-2,Math.floor(u))
  return path[i+1].clone().sub(path[i]).normalize()
}

// Caminho curvo de `base` na direção (azimute, inclinação a partir da vertical).
export function curve(h,base,azimuth,tilt,length,segments=4,bend=0,rng=null){
  const pts=[base.clone()]
  let a=tilt
  for(let i=1;i<=segments;i++){
    a+=bend/segments+(rng?(rng()-.5)*.12:0)
    const prev=pts[i-1],l=length/segments,d=h.direction(azimuth)
    pts.push(h.vec(prev.x+d.x*Math.sin(a)*l,prev.y+Math.cos(a)*l,prev.z+d.z*Math.sin(a)*l))
  }
  return pts
}

// Tubo com raio função de (t, ângulo): troncos com sapopema, cactos com
// costelas, colmos com nós. Anéis consecutivos ligados em faixa.
export function tube(b,h,path,radius,sides,mat,level=0,birth=-.2,options={}){
  const x=h.vec(1,0,0),y=h.vec()
  const base=options.joint??path[0]
  const close=options.cap!==false
  let first=-1,last=-1
  for(let j=0;j<path.length;j++){
    const p=path[j],t=j/(path.length-1)
    const dir=path[Math.min(j+1,path.length-1)].clone().sub(path[Math.max(0,j-1)]).normalize()
    if(Math.abs(x.dot(dir))>.98)x.set(0,0,1)
    x.addScaledVector(dir,-x.dot(dir)).normalize()
    y.crossVectors(dir,x)
    let start=-1
    for(let i=0;i<sides;i++){
      const a=i*tau/sides
      const n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a))
      const v=p.clone().addScaledVector(n,radius(t,a))
      const shade=(options.shade?.(t,a)??1)*(.8+.2*t)
      const id=b.point(v,n.clone().normalize(),mat,t,Math.cos(a),shade,base,level,birth)
      if(i===0)start=id
    }
    if(j)for(let i=0;i<sides;i++){
      const k=start+i,l=start+(i+1)%sides,pk=last+i,pl=last+(i+1)%sides
      b.triangle(pk,pl,k,level);b.triangle(k,pl,l,level)
    }
    if(j===0)first=start
    last=start
  }
  if(close){
    // Tampa superior em leque (topo do cacto, ponta do colmo).
    const top=path[path.length-1],dir=tangent(path,1)
    const c=b.point(top.clone().addScaledVector(dir,radius(1,0)*.35),dir,mat,1,0,1.05,base,level,birth)
    for(let i=0;i<sides;i++)b.triangle(last+i,last+(i+1)%sides,c,level)
  }
  return {first,last}
}

// Tronco cônico com leve tortuosidade. Retorna o caminho do eixo.
export function trunk(b,h,rng,{height,radius,top=radius*.45,lean=0,azimuth=rng()*tau,segments=6,
  wobble=.05,mat,level=0,sides=7,flare=0,ribs=0,ribDepth=0}){
  const path=[]
  for(let j=0;j<=segments;j++){
    const t=j/segments,d=h.direction(azimuth+Math.sin(t*3+azimuth)*.5)
    const off=lean*t*height+Math.sin(t*5.3+azimuth*2)*wobble*height*t
    path.push(h.vec(d.x*off,t*height,d.z*off))
  }
  tube(b,h,path,(t,a)=>{
    const r=radius+(top-radius)*t
    const buttress=flare?flare*radius*Math.max(0,1-t*7)*(.6+.4*Math.cos(a*5+azimuth)):0
    const rib=ribs?ribDepth*r*Math.max(0,Math.cos(a*ribs)):0
    return r+buttress+rib
  },sides,mat,level,-.2,{cap:false})
  return path
}

// Galho: tubo fino de `base` seguindo um arco. Retorna o caminho.
export function branch(b,h,rng,base,azimuth,tilt,length,radius,mat,level=0,bend=.35){
  const path=curve(h,base,azimuth,tilt,length,3,bend,rng)
  b.stalk(path,path.map((_,j)=>radius*(1-.6*j/(path.length-1))),mat,level,level?3:4,-.2,path[0])
  return path
}

// Tufo de folhas na ponta de um galho: lâminas em roseta inclinada.
export function leafCluster(b,h,rng,center,{count=7,length=.12,width=.05,mat,level=1,birth=.08,droop=-.02,arch=.02,segments=2}){
  for(let i=0;i<count;i++){
    const az=i*tau/count+rng()*.6
    b.blade(center,az,length*(.75+.5*rng()),droop*(.5+rng()),arch,width*(.8+.4*rng()),mat,level,segments,birth+rng()*.1)
  }
}

// Copa folhosa: galhos primários a partir do topo do tronco e tufos de folha
// nas pontas. `shape` ajusta a silhueta: 'round', 'umbrella', 'tall', 'open'.
export function canopy(b,h,rng,top,{radius,height,branches=7,bark,foliage,flowers=null,fruit=null,
  leafLength=.14,leafWidth=.06,clusters=3,leavesPer=7,shape='round',branchRadius=.04,bare=false}){
  const tips=[]
  for(let i=0;i<branches;i++){
    const az=i*tau/branches+rng()*.5
    const tilt=shape==='umbrella'?1.05+rng()*.25:shape==='tall'?.35+rng()*.25:shape==='open'?.8+rng()*.35:.6+rng()*.4
    const len=Math.hypot(radius,height*.6)*(.7+.35*rng())
    const path=branch(b,h,rng,top.clone().add(h.vec(0,-height*.1*rng(),0)),az,tilt,len,branchRadius,bark,0,shape==='umbrella'?.5:.3)
    const end=path[path.length-1]
    // Galhos secundários no nível médio.
    for(let k=0;k<2;k++){
      const s=along(path,.45+.3*k),az2=az+(k?.7:-.7)+(rng()-.5)*.4
      const sub=branch(b,h,rng,s,az2,tilt+.25,len*.45,branchRadius*.45,bark,1,.2)
      tips.push(sub[sub.length-1])
    }
    tips.push(end)
  }
  if(bare)return tips
  for(const [i,tip] of tips.entries()){
    for(let c=0;c<clusters;c++){
      const spread=radius*.28
      const p=tip.clone().add(h.vec((rng()-.5)*spread,(rng()-.3)*spread*.6,(rng()-.5)*spread))
      const level=c===0&&i%2===0?0:c===0?1:2
      leafCluster(b,h,rng,p,{count:level===0?Math.max(4,leavesPer-2):leavesPer,length:leafLength*(level===0?1.6:1),
        width:leafWidth*(level===0?1.6:1),mat:foliage,level,birth:.05})
      if(flowers&&rng()<.7){
        const f=p.clone().add(h.vec(0,leafLength*.3,0))
        b.petal(f,h.vec(0,1,0),h.vec(1,0,0),leafLength*.45,flowers,Math.max(1,level),.55)
        b.petal(f,h.vec(0,1,0),h.vec(0,0,1),leafLength*.45,flowers,Math.max(1,level),.55)
      }
      if(fruit&&rng()<.5)berry(b,h,p.clone().add(h.vec(0,-leafLength*.25,0)),leafLength*.22,fruit,Math.max(1,level),.6)
    }
  }
  return tips
}

// Fruto arredondado (laranja, pequi, umbu): octaedro arredondado barato.
export function berry(b,h,center,r,mat,level=1,birth=.6,squash=1){
  const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],
    [.7,.7,0],[-.7,.7,0],[0,.7,.7],[0,.7,-.7],[.7,-.7,0],[-.7,-.7,0],[0,-.7,.7],[0,-.7,-.7]]
  const ids=dirs.map(([x,y,z])=>{
    const n=h.vec(x,y,z).normalize()
    return b.point(center.clone().add(h.vec(n.x*r,n.y*r*squash,n.z*r)),n,mat,.5,0,1,center,level,birth)
  })
  const F=[[2,0,4],[2,4,1],[2,1,5],[2,5,0],[3,4,0],[3,1,4],[3,5,1],[3,0,5]]
  for(const [a,c,d] of F)b.triangle(ids[a],ids[c],ids[d],level)
}

// Folha pinada de palmeira: ráquis arqueada e folíolos em par.
export function pinnateFrond(b,h,rng,base,azimuth,{length,tilt=.9,droop=1.1,leaflets=14,leafletLength=.5,
  leafletWidth=.04,mat,rachis,level=0,birth=0,plume=false}){
  const path=curve(h,base,azimuth,tilt,length,5,droop,rng)
  b.stalk(path,path.map((_,j)=>.025*length*(1-.8*j/(path.length-1))),rachis,level,3,birth,path[0])
  for(let i=1;i<=leaflets;i++){
    const t=.12+.86*i/leaflets,p=along(path,t),d=tangent(path,t)
    const az=Math.atan2(d.z,d.x)
    const len=leafletLength*Math.sin(Math.PI*(.15+.8*t))
    const lvl=i%3===0?level:Math.min(2,level+1+(i%2))
    for(const side of [-1,1]){
      const tiltUp=plume?(rng()-.5)*.6:-.08
      b.blade(p,az+side*(1.05+.25*rng()),len,len*tiltUp,-len*.08,leafletWidth,mat,lvl,2,birth+.05)
    }
  }
  return path
}

// Folha em leque (carnaúba, buriti tem costapalmada, butiá é pinada).
export function fanFrond(b,h,rng,base,azimuth,{length,tilt=.7,petiole=.6,segments=16,radius=.6,mat,stalkMat,level=0,birth=0}){
  const path=curve(h,base,azimuth,tilt,petiole*length,3,.15,rng)
  b.stalk(path,path.map(()=>.018*length),stalkMat??mat,level,3,birth,path[0])
  const tip=path[path.length-1],d=tangent(path,1)
  const az=Math.atan2(d.z,d.x)
  for(let i=0;i<segments;i++){
    const s=(i/(segments-1)-.5)*2.6
    const lvl=i%2?Math.min(2,level+1):level
    b.blade(tip,az+s,radius*length*(.85+.2*rng()),radius*length*(.25-.2*Math.abs(s)),-.05*length,
      .11*radius*length,mat,lvl,2,birth+.05)
  }
  return path
}

// Palmeira completa: estipe + coroa de folhas pinadas ou em leque.
export function palm(b,h,rng,{height,radius=.18,crown=14,frondLength=3,leaflets=16,leafletLength=.7,
  leafletWidth=.05,bark,leaf,rachis=bark,fan=false,droop=1.2,lean=.04,clustered=0,plume=false,
  fruit=null,fruitSize=.03,shaft=null}){
  const stems=[]
  for(let s=0;s<=clustered;s++){
    const scale=s?(.55+.4*rng()):1
    const az=rng()*tau
    const path=trunk(b,h,rng,{height:height*scale,radius:radius*(s?.8:1),top:radius*.85,lean:lean+(s?.08:0),
      azimuth:az,mat:bark,sides:7,segments:7,wobble:.015,ribs:0})
    stems.push(path)
    const top=path[path.length-1]
    if(shaft){
      const sp=[top,top.clone().add(h.vec(0,height*.09,0))]
      b.stalk(sp,[radius*.95,radius*.7],shaft,0,7,-.2)
    }
    const crownBase=shaft?top.clone().add(h.vec(0,height*.08,0)):top
    const n=Math.round(crown*(s?.7:1))
    for(let i=0;i<n;i++){
      const azF=i*2.39996+rng()*.3
      const tilt=.25+1.2*(i/n)+rng()*.2
      const opts={length:frondLength*scale*(.8+.3*rng()),tilt,mat:leaf,level:i<n*.6?0:1,birth:-.2}
      if(fan)fanFrond(b,h,rng,crownBase,azF,{...opts,stalkMat:rachis})
      else pinnateFrond(b,h,rng,crownBase,azF,{...opts,droop,leaflets,leafletLength:leafletLength*scale,leafletWidth,rachis,plume})
    }
    if(fruit){
      for(let k=0;k<3;k++){
        const az=rng()*tau,d=h.direction(az)
        const c=top.clone().add(h.vec(d.x*radius*2,-.15-.1*k,d.z*radius*2))
        for(let f=0;f<6;f++)berry(b,h,c.clone().add(h.vec((rng()-.5)*.25,-rng()*.3,(rng()-.5)*.25)),fruitSize,fruit,1,.6)
      }
    }
  }
  return stems
}

// Cacto colunar com costelas; braços curvam para cima (mandacaru).
export function cactusColumn(b,h,rng,base,{height,radius,ribs=6,ribDepth=.25,mat,level=0,azimuth=0,tilt=0,
  armTurn=0,spines=null,segments=8,birth=-.2}){
  const path=[]
  for(let j=0;j<=segments;j++){
    const t=j/segments
    const a=tilt*(1-Math.min(1,t*1.8))+armTurn*t
    const d=h.direction(azimuth)
    const prev=path[j-1]??base
    if(j===0){path.push(base.clone());continue}
    const l=height/segments
    path.push(h.vec(prev.x+d.x*Math.sin(a)*l,prev.y+Math.cos(a)*l,prev.z+d.z*Math.sin(a)*l))
  }
  tube(b,h,path,(t,a)=>radius*(1-.18*t*t)*(1-ribDepth+ribDepth*Math.abs(Math.cos(a*ribs/2))),ribs*2,mat,level,birth,
    {shade:(t,a)=>.85+.15*Math.abs(Math.cos(a*ribs/2))})
  if(spines){
    for(let j=1;j<segments;j++){
      const p=along(path,j/segments)
      for(let r=0;r<ribs;r++){
        const a=r*tau/ribs+azimuth
        const n=h.vec(Math.cos(a),0,Math.sin(a))
        const q=p.clone().addScaledVector(n,radius*(1-.18*(j/segments)**2))
        b.thread(q,q.clone().addScaledVector(n,radius*.35).add(h.vec(0,radius*.1,0)),.004,a,spines,2,birth)
      }
    }
  }
  return path
}

// Roseta de folhas longas (bromélia, macambira, agave, alface aberta).
export function rosette(b,h,rng,{count=14,length=.5,width=.06,rise=.25,arch=.08,mat,level=0,rings=2,droop=0,
  center=h.vec(),birth=-.1,fold=true,bow=.3}){
  for(let r=0;r<rings;r++){
    const n=Math.round(count/rings),scale=1-r*.25
    for(let i=0;i<n;i++){
      const az=i*tau/n+r*.4+rng()*.25
      const lvl=r===0?level:Math.min(2,level+r)
      b.blade(center.clone().add(h.vec(0,r*.01,0)),az,length*scale*(.85+.3*rng()),rise*(1+r*.4)-droop,arch,width*scale,
        mat,lvl,4,birth+r*.05,fold,bow)
    }
  }
}

// Touceira de gramínea alta (braquiária, colonião, capim-barba-de-bode).
export function tussock(b,h,rng,{count=28,height=.8,width=.012,spread=.6,mat,level=0,seedHeads=0,head=null,
  headMat=null,center=h.vec()}){
  for(let i=0;i<count;i++){
    const az=rng()*tau,l=height*(.55+.5*rng())
    const lean=spread*(.3+.7*rng())
    const lvl=i%3===0?level:Math.min(2,level+1+(i%3===2?1:0))
    b.blade(center,az,l*lean,l,l*.12,width*(.8+.4*rng()),mat,lvl,4,-.1+rng()*.2,false,.2)
  }
  for(let i=0;i<seedHeads;i++){
    const az=rng()*tau,d=h.direction(az)
    const top=h.vec(center.x+d.x*height*.2,center.y+height*(1.05+.3*rng()),center.z+d.z*height*.2)
    b.stalk([center.clone(),top],[.003,.002],mat,1,3,.3)
    if(head)b.thread(top,top.clone().add(h.vec(d.x*.06,head,d.z*.06)),.01,az,headMat??mat,1,.45)
  }
}

// Folha larga com pecíolo (bananeira, helicônia, taioba, mamoeiro).
export function broadLeaf(b,h,rng,base,azimuth,{length,width,rise=.3,arch=.1,petiole=0,mat,stalkMat=mat,level=0,birth=0,
  segments=6,torn=false}){
  let start=base
  if(petiole>0){
    const path=curve(h,base,azimuth,.6,petiole,2,.2,rng)
    b.stalk(path,path.map(()=>width*.04),stalkMat,level,3,birth)
    start=path[path.length-1]
  }
  if(!torn){
    b.blade(start,azimuth,length,length*rise,length*arch,width,mat,level,segments,birth,true,.15)
    return
  }
  // Folha rasgada: faixas independentes ao longo da nervura.
  const strips=4
  for(let s=0;s<strips;s++){
    const t=s/strips
    const p=h.step(start,h.direction(azimuth),length*t*.9,length*rise*t*.8)
    b.blade(p,azimuth+(s%2?.12:-.12),length*(1-t)*.6+length*.25,length*rise*.3,length*arch*.4,width*.9,mat,
      s?Math.min(2,level+1):level,3,birth,true,.1)
  }
}
