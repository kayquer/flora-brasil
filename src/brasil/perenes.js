import {profile,tree,community,species,hybrid} from './perfil.js'
import * as F from './formas.js'

// Cultivos perenes: café, laranjeira, eucalipto e bananeira, e as árvores
// das agroflorestas: ingá (sombra do café) e jaqueira (cabruca).
// Contrato do módulo de bioma (ver src/brasil/LEIA-ME.md):
// profiles: id -> perfil (perfil.js); taxa: id -> nome científico;
// shapes: id -> (b,rng,h,variant,compact)=>void (construtor realista);
// communities: id -> community(...) para createBiome.

const tau=Math.PI*2

export const profiles={
  cafe:profile('perenes','Café','cafezal',2.5,1.6,.6,.08,6,14,0x2b5a26,0x6f7038,true,
    {woody:true,evergreen:true}),
  // pitch 5: pomares paulistas novos têm ~500 plantas/ha (6,5 a 7 m x 3 m).
  laranjeira:tree('perenes','Laranjeira','pomar',5,5,0x2a5a24,0x3f6a2a),
  eucalipto:tree('perenes','Eucalipto','silvicultura',22,3,0x7a9886,0x9aa486),
  bananeira:profile('perenes','Bananeira','bananal',4,3,1.3,.12,9,20,0x5f9a38,0x9a9a48,false,{evergreen:true}),
  // Árvore de sombra do café sombreado: leguminosa sempre-verde, podada para
  // abrir a sombra nas chuvas (Gliessman, Cap. 4). pitch 10: ~100 árvores/ha.
  inga:tree('perenes','Ingá','cafezalSombreado',10,10,0x3f6e2c,0x5c7232,{blooms:true}),
  // Jaqueira: frutífera exótica sempre-verde, sombra alta da cabruca baiana.
  jaqueira:tree('perenes','Jaqueira','cabruca',15,10,0x2f5626,0x4a5e2a)
}

export const taxa={
  cafe:species('Coffea arabica'),
  laranjeira:species('Citrus sinensis'),
  // Os plantios brasileiros são quase todos clones do híbrido "urograndis".
  eucalipto:hybrid('Eucalyptus × urograndis'),
  bananeira:hybrid('Musa × paradisiaca'),
  inga:species('Inga edulis'),
  jaqueira:species('Artocarpus heterophyllus')
}

// Direção i de n espalhada na esfera (espiral de Fibonacci).
function fib(i,n){
  const y=1-2*(i+.5)/n,r=Math.sqrt(Math.max(0,1-y*y)),a=i*2.39996
  return [Math.cos(a)*r,y,Math.sin(a)*r]
}

// ------------------------------------------------ copas de árvore (ingá, jaca)
// Mesmas funções locais de amazonia.js: massa de lâminas num elipsoide,
// casco fechado de copa e galho em tubo de seis lados.
function massa(b,h,rng,c,{rx,ry,n0=10,n1=0,len,width,mat,mat2=mat,birth=.05,flat=.25,spread=1.1,droop=0}){
  for(let i=0;i<n0+n1;i++){
    const lvl=i<n0?0:(i%2?1:2)
    const az=rng()*tau
    const ny=-flat+(1+flat)*Math.pow(rng(),.6)
    const s=Math.sqrt(Math.max(0,1-ny*ny))
    const k=lvl?.8+.25*rng():.3+.68*Math.cbrt(rng())
    const p=c.clone().add(h.vec(Math.cos(az)*s*rx*k,ny*ry*k,Math.sin(az)*s*rx*k))
    const L=len*(lvl?.6:1)*(.75+.5*rng())
    const elev=Math.atan2(ny*ry,s*rx)*.45+(rng()-.5)*spread-droop
    b.blade(p,az+(rng()-.5)*1.8,L*Math.cos(elev),L*Math.sin(elev),L*.08,width*(lvl?.6:1)*(.8+.4*rng()),
      k>.78?mat:mat2,lvl,2,birth+rng()*.1)
  }
}

function casco(b,h,rng,c,{rx,ry,mat,level=0,rings=5,sides=9,rough=.22,bottom=.45}){
  const ids=[]
  const bumps=Array.from({length:5},()=>[rng()*tau,rng()*2-1,.5+rng()])
  for(let j=0;j<=rings;j++){
    const v=j/rings,lat=-Math.PI/2*bottom+(Math.PI/2+Math.PI/2*bottom)*v
    const row=[]
    const n=j===rings?1:sides
    for(let i=0;i<n;i++){
      const a=i*tau/sides+(j%2)*.5*tau/sides
      const nx=Math.cos(lat)*Math.cos(a),ny=Math.sin(lat),nz=Math.cos(lat)*Math.sin(a)
      let k=1+(rng()-.5)*rough
      for(const [ba,by,bs] of bumps)k+=.12*bs*Math.max(0,Math.cos(a-ba)*Math.cos(lat)+by*ny*.5-.3)
      const p=h.vec(c.x+nx*rx*k,c.y+ny*ry*k,c.z+nz*rx*k)
      const n3=h.vec(nx/rx,ny/ry,nz/rx).normalize()
      row.push(b.point(p,n3,mat,.5+.5*ny,Math.cos(a),.72+.33*(ny+1)/2,c,level,-.2))
    }
    ids.push(row)
  }
  const lowC=b.point(h.vec(c.x,c.y-ry*Math.sin(Math.PI/2*bottom)*.9,c.z),h.vec(0,-1,0),mat,0,0,.65,c,level,-.2)
  for(let i=0;i<sides;i++)b.triangle(lowC,ids[0][(i+1)%sides],ids[0][i],level)
  for(let j=1;j<=rings;j++){
    const A=ids[j-1],B=ids[j]
    for(let i=0;i<sides;i++){
      const i1=(i+1)%sides
      if(B.length===1){b.triangle(A[i],A[i1],B[0],level);continue}
      b.triangle(A[i],A[i1],B[i],level);b.triangle(A[i1],B[i1],B[i],level)
    }
  }
}

function galho(b,h,rng,base,az,tilt,len,r,mat,level=0,bend=.3,sides=6){
  const path=F.curve(h,base,az,tilt,len,4,bend,rng)
  F.tube(b,h,path,t=>r*(1-.65*t),sides,mat,level,-.2,{cap:false})
  return path
}

// Folha pinada do ingá: ráquis com asa verde entre os pares de folíolos
// (o traço que separa o ingá das outras leguminosas) e 3 a 4 pares.
function folhaInga(b,h,rng,base,az,{len,mat,wing,level,birth=.06}){
  const path=F.curve(h,base,az,1.2,len,3,.25,rng)
  b.stalk(path,path.map(()=>.004),wing,level,3,birth)
  const pairs=4
  for(let i=1;i<=pairs;i++){
    const t=i/(pairs+.3),p=F.along(path,t),d=F.tangent(path,t),a=Math.atan2(d.z,d.x)
    // Asa da ráquis: lâmina estreita ao longo do eixo.
    b.blade(F.along(path,t-.2),a,len*.22,-len*.02,0,len*.07,wing,level,2,birth)
    const L=len*(.3+.12*i)
    for(const s of [-1,1])b.blade(p,a+s*1.05,L,-L*.12,L*.06,L*.36,mat,level,3,birth+.02,true,.1)
  }
}

// Vagem do ingá: cilindro longo, acanalado e levemente torto, pendente.
function vagemInga(b,h,rng,q,{len,r,mat,level,birth=.65}){
  const az=rng()*tau,d=h.direction(az),path=[]
  for(let j=0;j<=6;j++){
    const t=j/6
    path.push(q.clone().add(h.vec(d.x*len*.18*Math.sin(t*2.6),-len*t,d.z*len*.18*Math.sin(t*2.6))))
  }
  F.tube(b,h,path,(t,a)=>r*Math.pow(Math.sin(Math.PI*(.06+.9*t)),.35)*(1+.14*Math.cos(a*4)),8,mat,level,birth,
    {joint:q,shade:(t,a)=>.84+.16*Math.cos(a*4)})
}

// Jaca: fruto grande oblongo, de casca verruguenta, preso por pedúnculo curto.
function jaca(b,h,q,{len,r,mat,level,birth=.62,lean,sides=10}){
  const path=[]
  for(let j=0;j<=5;j++){
    const t=j/5
    path.push(q.clone().add(h.vec(lean.x*len*t,-len*t,lean.z*len*t)))
  }
  F.tube(b,h,path,(t,a)=>r*Math.pow(Math.sin(Math.PI*(.04+.92*t)),.6)*(1+.05*Math.cos(a*7+t*19)),sides,mat,level,birth,
    {joint:q,shade:(t,a)=>.86+.14*Math.cos(a*7+t*19)})
}

// Ramo plagiotrópico do café: quase horizontal, pares de folhas opostas no
// mesmo plano e rosetas de cerejas nos nós da madeira do ano anterior.
function plagiotropic(b,h,rng,base,az,tilt,len,m,compact){
  const path=F.curve(h,base,az,tilt,len,4,.3,rng)
  b.stalk(path,path.map((_,j)=>.011*(1-.6*j/(path.length-1))),m.twig,0,3,-.2,path[0])
  const pairs=Math.max(3,Math.round(len/(compact?.12:.06)))
  for(let i=1;i<=pairs;i++){
    const u=i/pairs,q=F.along(path,u*.97),d=F.tangent(path,u*.97)
    const a=Math.atan2(d.z,d.x),size=1-.45*u*u
    const big=compact||i%3===1,lvl=big?0:i%3===2?1:2
    for(const sd of [-1,1]){
      const L=(big?.21:.16)*size,W=(big?.085:.066)*size
      b.blade(q,a+sd*(1.25-.4*u),L,-.015,.016,W,rng()<.5?m.leafA:m.leafB,lvl,3,.02+.1*u,true,.25)
    }
    if(compact)continue
    // Cerejas agrupadas no nó (glomérulo), verdes e vermelhas juntas.
    if(i%2===0&&u>.1&&u<.78&&rng()<.9){
      const side=h.vec(-d.z,0,d.x).normalize(),up=h.vec(0,1,0)
      const n=7+Math.floor(rng()*7)
      for(let c=0;c<n;c++){
        const ca=c*tau/n+rng()*.4,ring=c%2?.022:.016
        const p=q.clone().addScaledVector(side,Math.cos(ca)*ring).addScaledVector(up,Math.sin(ca)*ring*.85-.006)
          .addScaledVector(d,(rng()-.5)*.02)
        cherry(b,h,p,.0115,rng()<.65?m.cherry:m.late,i%4?1:2,.6+.1*rng())
      }
    }
    // Florada: estrelinhas brancas nos nós.
    if(u>.15&&u<.85&&rng()<.35){
      for(let f=0;f<4;f++){
        const c=q.clone().add(h.vec((rng()-.5)*.035,.012,(rng()-.5)*.035))
        for(let k=0;k<5;k++)b.petal(c,h.direction(k*tau/5+f),h.vec(0,1,0),.014,m.flower,1,.5)
      }
    }
  }
}

// Cereja de café barata: octaedro alongado (6 vértices).
function cherry(b,h,c,r,mat,level,birth){
  const dirs=[[1,0,0],[-1,0,0],[0,1.2,0],[0,-1.2,0],[0,0,1],[0,0,-1]]
  const ids=dirs.map(([x,y,z])=>b.point(c.clone().add(h.vec(x*r,y*r,z*r)),h.vec(x,y,z).normalize(),mat,.5,0,1,c,level,birth))
  for(const [a,e,f] of [[2,0,4],[2,4,1],[2,1,5],[2,5,0],[3,4,0],[3,1,4],[3,5,1],[3,0,5]])b.triangle(ids[a],ids[e],ids[f],level)
}

// Lâmina de bananeira: nervura central arqueada e metades que caem para os
// lados, rasgadas pelo vento em tiras perpendiculares à nervura.
function bananaLeaf(b,h,rng,base,az,{length,width,tilt,droop,mat,rib,level=0,birth=0,tears=.5,petiole=.2,curl=.35,stations=12}){
  const path=F.curve(h,base,az,tilt,length,10,droop,rng)
  const r0=.045*length/2.2
  b.stalk(path,path.map((_,j)=>r0*(1-.75*j/(path.length-1))),rib,level,4,birth,base)
  const N=stations,seg=(1-petiole)/N
  for(const side of [-1,1]){
    const torn=Array.from({length:N+1},(_,j)=>j>0&&j<N&&rng()<tears)
    for(let j=0;j<N;j++){
      const rows=[]
      for(const end of [0,1]){
        const u=petiole+seg*(j+end),v=(u-petiole)/(1-petiole)
        const shape=Math.sqrt(Math.max(0,1-Math.pow(2*v-1,6)))
        const w=width*.5*Math.max(.14,shape)
        const p=F.along(path,u),d=F.tangent(path,u)
        const s=h.vec(-d.z,0,d.x)
        if(s.lengthSq()<1e-6)s.set(1,0,0)
        s.normalize().multiplyScalar(side)
        const cut=torn[j+end]?(end?-1:1)*.3*seg*length:0
        rows.push([
          p.clone().addScaledVector(s,r0*.6),
          p.clone().addScaledVector(s,w*.5).addScaledVector(d,cut*.35).add(h.vec(0,-w*curl*.25,0)),
          p.clone().addScaledVector(s,w).addScaledVector(d,cut).add(h.vec(0,-w*curl,0))
        ])
      }
      const [A,B]=rows
      const n=h.vec().subVectors(A[2],A[0]).cross(h.vec().subVectors(B[0],A[0])).normalize()
      if(n.y<0)n.negate()
      const ids=rows.map((row,e)=>row.map((p,k)=>b.point(p,n,mat,(j+e)/N,side*k/2,.82+.1*k+.06*((j+e)%2),base,level,birth)))
      b.triangle(ids[0][0],ids[0][1],ids[1][1],level);b.triangle(ids[0][0],ids[1][1],ids[1][0],level)
      b.triangle(ids[0][1],ids[0][2],ids[1][2],level);b.triangle(ids[0][1],ids[1][2],ids[1][1],level)
    }
  }
  return path
}

// Cacho: engaço que sai do topo, faz um arco e desce; pencas de dedos
// curvados para cima e, na ponta, o coração roxo.
function bananaBunch(b,h,rng,top,az,{hands,compact,m}){
  const d=h.direction(az),up=h.vec(0,1,0)
  const at=(o,y)=>top.clone().addScaledVector(d,o).addScaledVector(up,y)
  const stalk=[at(0,-.05),at(.16,.14),at(.38,.12),at(.55,-.08),at(.63,-.38),at(.66,-.7),at(.66,-1.05),at(.65,-1.4),at(.64,-1.62)]
  b.stalk(stalk,stalk.map((_,j)=>.04-.022*j/(stalk.length-1)),m.peduncle,0,5,.45,top)
  const hang=stalk.slice(4)
  const fingers=compact?6:11
  for(let k=0;k<hands;k++){
    const t=k/(hands)*.62,c=F.along(hang,t),size=1-.25*k/hands
    for(let f=0;f<fingers;f++){
      const a=f*tau/fingers+k*.7
      for(const row of compact?[0]:[0,1]){
        const ar=a+row*tau/fingers/2,rr=h.direction(ar),y0=-row*.04
        const p0=c.clone().addScaledVector(rr,.035).add(h.vec(0,y0,0))
        const L=.19*size
        const path=[p0,p0.clone().addScaledVector(rr,L*.38).add(h.vec(0,-L*.05,0)),
          p0.clone().addScaledVector(rr,L*.62).add(h.vec(0,L*.3,0)),
          p0.clone().addScaledVector(rr,L*.7).add(h.vec(0,L*.72,0))]
        b.stalk(path,[.011,.018,.017,.008],m.banana,compact?0:row?1:0,compact?3:5,.55,c)
      }
    }
  }
  // Coração (inflorescência masculina) em gota, apontando para baixo.
  const end=stalk[stalk.length-1]
  const heart=[0,1,2,3,4,5,6].map(i=>end.clone().add(h.vec(0,-.06-.055*i,0)))
  F.tube(b,h,heart,t=>.012+.09*Math.pow(Math.sin(Math.PI*Math.min(1,.12+t*.95)),.85)*(1-.25*t),8,m.heart,0,.5,
    {shade:(t,a)=>.82+.18*Math.abs(Math.cos(a*2.5))})
  if(!compact){
    // Uma bráctea levantada mostrando o forro mais claro.
    const p=F.along(heart,.25),a=az+1.2
    b.petal(p.clone().addScaledVector(h.direction(a),.05),h.vec(Math.cos(a)*.6,-.8,Math.sin(a)*.6).normalize(),
      h.direction(a),.09,m.bract,1,.5)
  }
}

function bananaPlant(b,h,rng,origin,{height,leaves,width,bunch,hands,dead,compact,young=false,m}){
  const lean=young?.03:.04
  const az0=rng()*tau
  const path=[]
  for(let j=0;j<=6;j++){
    const t=j/6,d=h.direction(az0)
    path.push(origin.clone().add(h.vec(d.x*lean*height*t*t,t*height,d.z*lean*height*t*t)))
  }
  const r=young?.055:.13
  F.tube(b,h,path,t=>r*(1.05-.28*t)*(t<.05?1.08:1),9,m.stem,0,-.2,
    {cap:false,shade:(t,a)=>1-.32*Math.max(0,Math.sin(a*3+t*17)*Math.sin(t*29+a*2))})
  const top=path[path.length-1]
  // Folha nova ainda enrolada (charuto) no centro.
  const cig=F.curve(h,top,az0+2,.12,height*.38,3,.1,rng)
  b.stalk(cig,[r*.45,r*.4,r*.32,r*.08],m.leafYoung,0,5,-.2,top)
  for(let i=0;i<leaves;i++){
    const u=i/Math.max(1,leaves-1)
    const az=az0+i*2.39996+(rng()-.5)*.3
    const tilt=young?.35+.45*u:.5+.75*u+(rng()-.5)*.15
    const len=(young?.55:.85+.2*rng())*height*(young?1:.75)
    bananaLeaf(b,h,rng,top.clone().add(h.vec(0,-.04*i,0)),az,{length:len,width:width*(young?.6:.9+.2*rng()),tilt,
      droop:young?.4:.9+.6*u,mat:i%3===2?m.leafB:m.leafA,rib:m.rib,level:0,birth:-.1+.04*i,
      tears:young?.1:.25+.5*u,stations:compact?6:12,curl:young?.2:.35})
  }
  for(let i=0;i<dead;i++){
    const az=az0+1+i*2.6
    bananaLeaf(b,h,rng,top.clone().add(h.vec(0,-.2,0)),az,{length:height*.55,width:width*.6,tilt:2.75,droop:-.2,
      mat:m.dry,rib:m.dry,level:compact?0:1,birth:.3,tears:.7,stations:compact?4:8,curl:.8})
  }
  if(bunch)bananaBunch(b,h,rng,top,az0+Math.PI*.8,{hands,compact,m})
  return top
}

export const shapes={
  // Arbusto em renque com haste ortotrópica e ramos plagiotrópicos em
  // camadas quase horizontais (cruzados a 90° de um nó para o outro).
  cafe(b,rng,h,variant,compact){
    const m={
      bark:h.paint(0x8c8068,0x857a62,.02,0),
      twig:h.paint(0x5d7a3a,0x6e6a48,.05,0),
      leafA:h.paint(0x22491d,0x2a5023,.1,1),
      leafB:h.paint(0x2f6428,0x386a2c,.12,1),
      cherry:h.paint(0x7aa33c,0xb3141c,.12,4),
      late:h.paint(0x8aae40,0xd8452a,.12,4),
      flower:h.paint(0xfbfaf3,0xf1ecdc,.3,3)
    }
    const height=[2.5,2.15,2.75][variant]
    const reach=[.9,.78,1.0][variant]
    const stems=variant===2?2:1
    for(let s=0;s<stems;s++){
      const az0=rng()*tau,H=height*(s?.9:1)
      const stem=F.trunk(b,h,rng,{height:H,radius:.03,top:.01,lean:s?.08:.015,azimuth:az0+s*Math.PI,segments:6,
        wobble:.006,mat:m.bark,sides:5})
      const nodes=Math.round((H-.32)/(compact?.15:.08))
      for(let k=0;k<nodes;k++){
        const t=k/(nodes-1),y=.3+(H-.45)*t
        // A planta 1 perdeu a saia: os ramos mais baixos secaram.
        if(variant===1&&k<2)continue
        const p=F.along(stem,y/H)
        const len=reach*(1-.6*Math.pow(t,1.5))*(.85+.3*rng())
        const tilt=1.12+.38*(1-t)+(rng()-.5)*.08
        for(const side of [0,Math.PI]){
          plagiotropic(b,h,rng,p,az0+k*Math.PI/2+side+(rng()-.5)*.25,tilt,len,m,compact)
        }
      }
      // Broto do ponteiro.
      const tip=stem[stem.length-1]
      for(const sd of [-1,1])b.blade(tip,az0+sd*1.4,.09,.05,.01,.04,m.leafB,1,2,.1,true,.2)
    }
  },

  // Copa arredondada e densa, com a saia levantada (poda de pomar) e aberta
  // em janelas: o tronco curto e as 3 a 5 pernadas em taça ficam à vista.
  laranjeira(b,rng,h,variant,compact){
    const bark=h.paint(0x6d6352,0x6a604f,.02,0)
    const wood=h.paint(0x655f44,0x655f44,.04,0)
    const leaves=[h.paint(0x1d461b,0x214c1e,.1,1),h.paint(0x2b5e24,0x30652a,.12,1),h.paint(0x3c7a2e,0x3f7a30,.14,1)]
    const fruit=h.paint(0xe0901c,0xf27c0c,.1,4)
    const H=[5,4.4,5.6][variant],trunkH=[.7,.55,.85][variant]
    const rx=[2.3,2.1,2.5][variant],low=[1.05,.9,1.15][variant]
    const cy=(H+low)/2,ry=(H-low)/2,center=h.vec(0,cy,0)
    const trunkPath=F.trunk(b,h,rng,{height:trunkH,radius:.17,top:.14,segments:3,wobble:.03,mat:bark,sides:8})
    const top=trunkPath[trunkPath.length-1]
    const onShell=(x,y,z,r)=>h.vec(x*rx*r,cy+y*ry*r,z*rx*r)
    // Pernadas: 3 a 5 galhos principais abertos em taça.
    const limbs=[4,3,5][variant]
    for(let i=0;i<limbs;i++){
      const az=i*tau/limbs+rng()*.4
      const path=F.curve(h,top,az,.55+.25*rng(),rx*.75,4,-.25,rng)
      b.stalk(path,path.map((_,j)=>.12-.08*j/(path.length-1)),bark,0,6,-.2,top)
      if(compact)continue
      for(const t of [.4,.75,1]){
        const s=F.along(path,t)
        for(let k=0;k<3;k++){
          const [x,y,z]=fib(Math.floor(rng()*200),200)
          const target=onShell(x,Math.abs(y)*.8+(rng()-.3)*.4,z,.78)
          if(target.clone().sub(s).length()>rx*1.1)continue
          const mid=s.clone().lerp(target,.5).add(h.vec(0,.1,0))
          b.stalk([s,mid,target],[.035,.02,.009],wood,1,3,-.2,s)
        }
      }
    }
    // Massa de folhas: casca externa no nível 0 e miolo para não vazar luz.
    // Leve irregularidade na casca da copa para não parecer uma bola perfeita.
    const bump=(x,y,z)=>1+.07*Math.sin(x*5+variant)*Math.cos(z*4-y*3)+.05*Math.sin(y*7+z*3)
    const shell=compact?150:320
    for(let i=0;i<shell;i++){
      const [x,y,z]=fib(i,shell)
      if(cy+y*ry<low)continue
      // Janelas na copa e a face de baixo mais rala: deixam ver as pernadas.
      if(Math.sin(x*4.1+variant*1.7)*Math.sin(y*3.3-z*2.6)*Math.sin(z*3.7+x*1.3)>.52)continue
      if(y<-.5&&rng()<.5)continue
      const r=(.9+.08*rng())*bump(x,y,z),p=onShell(x,y,z,r)
      const n=h.vec(x/rx,y/ry,z/rx).normalize()
      const base=p.clone().addScaledVector(n,-.08)
      for(let j=0;j<4;j++){
        const az=rng()*tau,L=.36*(.85+.3*rng())
        const lift=n.y*.6+(rng()-.5)*.5
        b.blade(base,az,L*(1-.4*Math.abs(lift)),L*lift,.03,.22,leaves[(i+j)%3],0,3,.02,true,.2)
      }
      if(compact)continue
      for(let j=0;j<6;j++){
        const az=rng()*tau,c=p.clone().add(h.vec((rng()-.5)*.2,(rng()-.5)*.15,(rng()-.5)*.2)).addScaledVector(n,.04)
        b.blade(c,az,.1,.02+.06*n.y,.015,.048,leaves[j%3],j<3?1:2,2,.06,true,.2)
      }
    }
    // Miolo: segunda camada para a copa não vazar luz.
    const core=compact?30:70
    for(let i=0;i<core;i++){
      const [x,y,z]=fib(i,core)
      if(y<0||cy+y*ry*.62<low)continue
      const p=onShell(x,y,z,.62)
      for(let j=0;j<3;j++)b.blade(p,rng()*tau,.34,(rng()-.3)*.25,.04,.26,leaves[j%3],0,3,.02,true,.2)
    }
    // Laranjas na superfície da copa, mais na metade de baixo e no meio.
    const count=Math.round([60,44,70][variant]*(compact?.5:1))
    for(let i=0;i<count;i++){
      const [x,y,z]=fib(i*7%97,97)
      const yy=y*.75-.12
      if(cy+yy*ry<low+.15)continue
      const n=h.vec(x/rx,yy/ry,z/rx).normalize()
      const p=onShell(x,yy,z,.92*bump(x,yy,z)).addScaledVector(n,.2+.06*rng())
      F.berry(b,h,p,.072+.012*rng(),fruit,i<30?0:1,.3,.95)
    }
  },

  // Tronco reto, liso e claro com casca soltando em tiras; copa rala e
  // estreita só no alto, folhas pendentes verde-acinzentadas.
  eucalipto(b,rng,h,variant,compact){
    const bark=h.paint(0xe2dccb,0xdad2bf,.02,0)
    const old=h.paint(0x8a6a4e,0x7d6046,.04,0)
    const twig=h.paint(0x9c8a6c,0x9c8a6c,.04,0)
    const leafA=h.paint(0x6c8c7a,0x7a9276,.14,1),leafB=h.paint(0x85a08b,0x90a082,.14,1)
    const H=[22,19.5,24.5][variant]
    const az0=rng()*tau,lean=[.006,.012,.004][variant]
    const path=[]
    for(let j=0;j<=12;j++){
      const t=j/12,d=h.direction(az0+t)
      path.push(h.vec(d.x*lean*H*t+Math.sin(t*7+az0)*.04*t,t*H,d.z*lean*H*t))
    }
    const R=[.21,.17,.23][variant]
    F.tube(b,h,path,(t,a)=>.025+R*Math.pow(1-t,1.15)+(t<.02?.05:0),compact?7:10,bark,0,-.2,
      {cap:false,shade:(t,a)=>{
        const patch=Math.sin(a*3+t*41+az0)*Math.cos(t*23-a*2)
        return 1-.22*Math.max(0,patch)+(t<.08?-.35:0)
      }})
    // Casca velha soltando em fitas no terço de baixo.
    if(!compact){
      for(let i=0;i<22;i++){
        const t=.02+.3*rng(),a=rng()*tau
        const r=.025+R*Math.pow(1-t,1.15)
        const n=h.direction(a),p=F.along(path,t).addScaledVector(n,r)
        const len=.5+.8*rng()
        b.thread(p,p.clone().addScaledVector(n,.04+.08*rng()).add(h.vec(0,-len,0)),.06+.05*rng(),a+Math.PI/2,old,i%2?1:2,-.2)
      }
      // Tocos de galhos secos que a árvore largou.
      for(let i=0;i<3;i++){
        const t=.35+.15*i+.05*rng(),a=rng()*tau
        F.branch(b,h,rng,F.along(path,t),a,1.1,.35,.018,twig,1,.1)
      }
    }
    const crownBase=H*[.58,.62,.55][variant]
    const n=compact?9:[15,12,17][variant]
    const clump=(p,big,lvl)=>{
      if(big){
        for(let k=0;k<5;k++){
          const az=rng()*tau
          b.blade(p,az,.2,-.7-.3*rng(),-.05,.3,k%2?leafA:leafB,lvl,3,.05,true,.2)
        }
      }
      if(compact)return
      for(let k=0;k<9;k++){
        const az=rng()*tau
        const q=p.clone().add(h.vec((rng()-.5)*.35,(rng()-.5)*.25,(rng()-.5)*.35))
        b.blade(q,az,.05,-.17-.08*rng(),-.02,.035,k%2?leafA:leafB,k<5?1:2,3,.08,true,.2)
      }
    }
    for(let i=0;i<n;i++){
      const u=i/n,y=crownBase+(H*.95-crownBase)*u
      const az=az0+i*2.39996+(rng()-.5)*.4
      // Galhos que saem abertos e se curvam para cima: copa estreita.
      const tilt=1-.4*u+(rng()-.5)*.2
      const len=(1.2+1.8*(1-u))*(.75+.45*rng())
      const p=F.along(path,y/H)
      const br=F.branch(b,h,rng,p,az,tilt,len,.045*(1-.5*u),twig,0,-.55)
      for(const t of [.35,.6,.82,1])clump(F.along(br,t).add(h.vec((rng()-.5)*.3,0,(rng()-.5)*.3)),true,0)
      // Raminhos laterais pendentes.
      if(!compact)for(const s of [-1,1]){
        const side=F.branch(b,h,rng,F.along(br,.45+.2*(s+1)/2),az+s*(.7+.3*rng()),tilt+.3,len*.4,.015,twig,1,.5)
        clump(side[side.length-1],true,1)
      }
    }
    // Ponteiro (líder) com folhas novas.
    clump(path[path.length-1].clone(),true,0)
    clump(F.along(path,.97),true,0)
  },

  // Pseudocaule com manchas, folhas enormes rasgadas, cacho pendente com o
  // coração roxo; touceira com filhotes ao lado da planta-mãe.
  bananeira(b,rng,h,variant,compact){
    const m={
      stem:h.paint(0x6f8a3e,0x7a8240,.06,0),
      rib:h.paint(0x8aa860,0x8a9a50,.1,1),
      leafA:h.paint(0x2f6a22,0x386c24,.14,1),
      leafB:h.paint(0x3f7a28,0x487a2a,.14,1),
      leafYoung:h.paint(0x78b044,0x7aa842,.2,1),
      dry:h.paint(0x8a6a3a,0x7a5a30,.3,6),
      peduncle:h.paint(0x5f7a32,0x6a7a38,.06,0),
      banana:h.paint(0x6f9e2e,0xa8b03a,.1,4),
      heart:h.paint(0x6a1f3c,0x5c1a34,.1,3),
      bract:h.paint(0xa5405a,0x93344c,.2,3)
    }
    const height=[3,2.6,3.3][variant]
    bananaPlant(b,h,rng,h.vec(),{height,leaves:compact?6:[8,7,9][variant],width:.62,bunch:true,
      hands:[7,4,8][variant],dead:compact?1:[2,1,2][variant],compact,m})
    // Filhotes da touceira.
    const pups=[[1.2,.5],[.9],[1.6,.7]][variant]
    for(const [i,s] of pups.entries()){
      const a=i*2.3+variant+.5,d=.45+.15*i
      bananaPlant(b,h,rng,h.vec(Math.cos(a)*d,0,Math.sin(a)*d),{height:s,leaves:s>1?5:3,width:s>1?.5:.32,
        bunch:false,dead:0,compact,young:true,m})
    }
  },

  // Tronco curto e galhos abertos quase na horizontal: copa larga, baixa e
  // achatada, em guarda-chuva vazado, que deixa luz filtrada passar para o
  // café. Pompons brancos de estames e vagens longas, verdes e acanaladas.
  inga(b,rng,h,variant,compact){
    const bark=h.paint(0x7a6e5c,0x74685a,.02,0)
    const leaf=h.paint(0x3f6e2c,0x557232,.25,1)
    const dark=h.paint(0x2c5222,0x3e5a26,.18,1)
    const wing=h.paint(0x5a7a34,0x6a7a38,.15,1)
    const white=h.paint(0xf4f2e6,0xece6d2,.5,3)
    const pod=h.paint(0x6f8a3a,0x8a8a3a,.12,4)
    const H=[10,8.8,11.5][variant]
    const fuste=[2.2,1.8,2.6][variant]
    const path=F.trunk(b,h,rng,{height:fuste,radius:.26,top:.2,lean:.05,segments:3,wobble:.03,mat:bark,sides:8,flare:.2})
    const top=path[path.length-1]
    const R=H*[.6,.62,.55][variant]
    const crownY=H*.78
    const nb=compact?5:[6,5,7][variant]
    const clumps=[]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5
      const tilt=.95+.25*rng()
      const rise=crownY-fuste
      const len=Math.hypot(R*.8,rise)*(.85+.2*rng())
      const bp=galho(b,h,rng,top,az,tilt,len,.14,bark,0,.15,6)
      const tip=bp[bp.length-1]
      clumps.push({c:tip.clone().add(h.vec(0,.4,0)),r:R*.34})
      clumps.push({c:F.along(bp,.55).add(h.vec(0,.7,0)),r:R*.26})
      if(!compact){
        const sp=galho(b,h,rng,F.along(bp,.45),az+(rng()<.5?-1:1)*(.7+.3*rng()),tilt+.15,len*.5,.05,bark,1,.2,4)
        clumps.push({c:sp[sp.length-1].clone().add(h.vec(0,.3,0)),r:R*.2})
      }
    }
    clumps.push({c:top.clone().add(h.vec(0,crownY-fuste+.4,0)),r:R*.36})
    const ry=(H-crownY)*.9
    for(const [i,{c,r}] of clumps.entries()){
      casco(b,h,rng,c,{rx:r*.75,ry:ry*.55,mat:dark,sides:compact?6:8,rings:compact?3:4,rough:.35,bottom:.3})
      massa(b,h,rng,c,{rx:r,ry:ry*.75,n0:Math.round((compact?1.5:3)*r*ry),n1:compact?0:Math.round(2*r*ry),
        len:.5,width:.2,mat:leaf,mat2:dark,flat:.15,spread:.9})
      if(compact)continue
      // Folhas pinadas de perto, com a asa da ráquis, na borda da copa.
      for(let k=0;k<4;k++){
        const az=rng()*tau,p=c.clone().add(h.vec(Math.cos(az)*r*.85,(rng()-.3)*ry*.5,Math.sin(az)*r*.85))
        folhaInga(b,h,rng,p,az,{len:.32,mat:leaf,wing,level:2})
      }
      // Pompons brancos por cima e vagens pendentes por baixo da copa.
      for(let k=0;k<3;k++){
        const az=rng()*tau,p=c.clone().add(h.vec(Math.cos(az)*r*.7,ry*(.25+.3*rng()),Math.sin(az)*r*.7))
        F.berry(b,h,p,.035,white,k?2:1,.5,.85)
      }
      if(i%2===0)for(let k=0;k<2;k++){
        const az=rng()*tau,q=c.clone().add(h.vec(Math.cos(az)*r*.6,-ry*.35,Math.sin(az)*r*.6))
        vagemInga(b,h,rng,q,{len:.45+.35*rng(),r:.022,mat:pod,level:k?2:1})
      }
    }
    // Vagens grandes no nível de longe: lidas como franja verde sob a copa.
    const np=compact?3:[6,5,8][variant]
    for(let k=0;k<np;k++){
      const {c,r}=clumps[k%clumps.length],az=rng()*tau
      vagemInga(b,h,rng,c.clone().add(h.vec(Math.cos(az)*r*.5,-ry*.3,Math.sin(az)*r*.5)),{len:.7,r:.03,mat:pod,level:0})
    }
  },

  // Tronco grosso e copa densa em domo, verde-escura e brilhante, de folhas
  // coriáceas; jacas enormes presas no tronco e nos galhos grossos.
  jaqueira(b,rng,h,variant,compact){
    const bark=h.paint(0x5e5244,0x5a4e40,.02,0)
    const leaf=h.paint(0x2f5a26,0x44602a,.3,1)
    const dark=h.paint(0x1f3e1c,0x2e4a20,.2,1)
    const young=h.paint(0x5a8a34,0x5a7a30,.3,1)
    const fruit=h.paint(0x8a9a36,0xa8a23a,.1,4)
    const H=[15,13,16.5][variant]
    const fuste=H*[.28,.24,.3][variant]
    const r0=[.42,.36,.48][variant]
    const path=F.trunk(b,h,rng,{height:fuste,radius:r0,top:r0*.7,lean:.02,segments:4,wobble:.015,mat:bark,sides:9,flare:.25})
    const top=path[path.length-1]
    const crown=H-fuste
    const rx=H*[.36,.38,.34][variant]
    const nb=compact?4:[5,5,6][variant]
    const limbs=[],clumps=[]
    galho(b,h,rng,top,rng()*tau,.12,crown*.55,r0*.6,bark,0,0)
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5
      const tilt=.6+.3*rng()
      const len=crown*.6*(.85+.25*rng())
      const bp=galho(b,h,rng,F.along(path,.85+.15*rng()),az,tilt,len,r0*.42,bark,0,.25)
      limbs.push(bp)
      clumps.push({c:bp[bp.length-1].clone().add(h.vec(0,.5,0)),r:rx*.42})
    }
    // Domo: casco grande central e cascos menores nas pontas dos galhos.
    const center=top.clone().add(h.vec(0,crown*.5,0))
    casco(b,h,rng,center,{rx:rx*.92,ry:crown*.47,mat:dark,sides:compact?8:12,rings:compact?4:6,rough:.25,bottom:.55})
    massa(b,h,rng,center,{rx,ry:crown*.5,n0:compact?60:140,n1:compact?0:120,len:.34,width:.15,mat:leaf,mat2:dark,flat:.4})
    for(const {c,r} of clumps){
      casco(b,h,rng,c,{rx:r*.85,ry:r*.7,mat:dark,sides:compact?6:8,rings:3,rough:.3})
      massa(b,h,rng,c,{rx:r,ry:r*.8,n0:compact?10:24,n1:compact?0:20,len:.3,width:.13,mat:rng()<.3?young:leaf,mat2:dark})
    }
    // Caulifloria: jacas no tronco e na base dos galhos grossos.
    const nf=compact?4:[8,6,10][variant]
    for(let i=0;i<nf;i++){
      const onTrunk=i<nf*.6
      let c,r
      if(onTrunk){const t=.3+.65*rng();c=F.along(path,t);r=r0*(1-.3*t)}
      else{const bp=limbs[i%limbs.length],t=.05+.25*rng();c=F.along(bp,t);r=r0*.42*(1-.65*t)}
      const a=i*2.39996+rng()*.4,out=h.direction(a)
      const q=c.clone().addScaledVector(out,r+.06)
      jaca(b,h,q,{len:.55+.2*rng(),r:.2+.04*rng(),mat:fruit,level:i<4?0:1,lean:out.clone().multiplyScalar(.15),sides:compact?6:10})
    }
  }
}

export const communities={
  cafezal:community(2.4,.5,.15,.6,.1,['cafe']),
  // Café sombreado (Gliessman, Cap. 4): café no estrato baixo, ingá como
  // árvore de sombra podada conforme a estação e bananeira no meio.
  cafezalSombreado:community(6,.55,.14,.6,.1,['cafe','inga','bananeira']),
  laranjal:community(4.8,.45,.12,.65,.14,['laranjeira']),
  eucaliptal:community(20,.4,.1,.7,.25,['eucalipto']),
  bananal:community(3.8,.65,.15,.55,.12,['bananeira'])
}
