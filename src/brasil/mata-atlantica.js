import {profile,tree,community,species,genus} from './perfil.js'
import * as F from './formas.js'

// Mata Atlântica: sub-bosque úmido (bromélia, helicônia-ereta, begônia,
// samambaiaçu), borda de mata (embaúba, quaresmeira, juçara), a mata de
// araucária do planalto sul (araucária, imbuia, pinheiro-bravo, erva-mate) e
// as árvores altas que sombreiam a cabruca baiana (jequitibá-rosa, cedro).
// Contrato em src/brasil/LEIA-ME.md.

const tau=Math.PI*2
const B='mataAtlantica'

export const profiles={
  bromeliaTanque:profile(B,'Bromélia-tanque',B,.7,.9,.35,.08,3,8,0x6c9450,0x86924e,true,{evergreen:true}),
  samambaiacu:tree(B,'Samambaiaçu',B,4,3,0x4f8a3a,0x77883f),
  palmitoJucara:tree(B,'Palmito-juçara',B,10,3,0x4f7f3a,0x6f8a45),
  quaresmeira:tree(B,'Quaresmeira',B,9,6,0x3f6b35,0x5c7a3a,{blooms:true}),
  embauba:tree(B,'Embaúba-prateada',B,9,5,0x8e9f86,0xa9ae90),
  araucaria:tree(B,'Araucária',B,18,7,0x2d4a2c,0x44583a),
  begonia:profile(B,'Begônia',B,.45,.5,.2,.15,2.5,7,0x3f6b35,0x5a7a3a,true,{evergreen:true}),
  // Helicônia nativa de inflorescência ereta (a pendente, H. rostrata, é
  // amazônica e está em amazonia.js).
  heliconiaEreta:profile(B,'Helicônia-ereta',B,2.4,1.5,.6,.12,6,14,0x3f7a35,0x6a8a3a,true,{evergreen:true}),
  // Mata de araucárias: erva-mate no sub-bosque, imbuia e pinheiro-bravo no dossel.
  ervaMate:tree(B,'Erva-mate',B,8,5,0x2f5a2c,0x4a6234),
  imbuia:tree(B,'Imbuia',B,18,10,0x2f4f2a,0x4a5a32),
  pinheiroBravo:tree(B,'Pinheiro-bravo',B,12,6,0x2e4f30,0x45583a),
  // Sombra alta da cabruca (sul da Bahia). O jequitibá troca parte das folhas
  // na seca (semidecíduo); o cedro perde todas (caducifólio).
  jequitibaRosa:tree(B,'Jequitibá-rosa',B,35,16,0x4a6e2e,0x7a7a34,{dryLeaves:.45}),
  cedro:tree(B,'Cedro-rosa',B,25,12,0x4f7a32,0x8a8a3a,{evergreen:false})
}

export const taxa={
  bromeliaTanque:genus('Aechmea'),
  samambaiacu:species('Dicksonia sellowiana'),
  palmitoJucara:species('Euterpe edulis'),
  quaresmeira:species('Pleroma granulosum'),
  // A embaúba de folha prateada da Mata Atlântica é C. hololeuca;
  // C. pachystachya é a embaúba-branca, de folha verde por cima.
  embauba:species('Cecropia hololeuca'),
  araucaria:species('Araucaria angustifolia'),
  begonia:genus('Begonia'),
  heliconiaEreta:species('Heliconia velloziana'),
  ervaMate:species('Ilex paraguariensis'),
  imbuia:species('Ocotea porosa'),
  pinheiroBravo:species('Podocarpus lambertii'),
  jequitibaRosa:species('Cariniana legalis'),
  cedro:species('Cedrela fissilis')
}

// ---------------------------------------------------------------- auxiliares

// Folha pinada genérica: ráquis arqueada e pínulas em par. `hang` é a queda
// da pínula em relação ao comprimento (juçara: folíolos pendentes).
function frond(b,h,rng,base,az,{length,tilt,droop,pairs,pinna,ratio=.25,mat,rachis,level=0,birth=-.1,
  hang=-.08,spread=1.25,lobed=false,segments=2,rachisR=.012,fold=false}){
  const path=F.curve(h,base,az,tilt,length,6,droop,rng)
  b.stalk(path,path.map((_,j)=>rachisR*(1-.7*j/(path.length-1))),rachis,level,3,birth,path[0])
  for(let i=1;i<=pairs;i++){
    const t=.08+.9*i/pairs,p=F.along(path,t),d=F.tangent(path,t)
    const a=Math.atan2(d.z,d.x)
    const len=pinna*Math.sin(Math.PI*(.14+.8*t))
    const lvl=i%2?level:Math.min(2,level+1)
    // Pínulas do nível de longe ficam simples; as de perto recortadas.
    const far=lvl===level&&lobed
    for(const s of [-1,1])b.blade(p,a+s*(spread+.15*(rng()-.5)),len,len*hang,len*.05,len*ratio,mat,lvl,
      far?Math.min(3,segments):segments,birth+.05,fold,0,lobed&&!far)
  }
  return path
}

// Tufo de folhas em várias inclinações (copa vista de lado e de cima).
function tuft(b,h,rng,p,{count=6,length,width,mat,level,birth=.05}){
  for(let i=0;i<count;i++){
    const az=i*tau/count+rng()*.7,l=length*(.7+.45*rng())
    b.blade(p,az,l,l*(rng()-.45)*1.1,l*.08,width*(.8+.4*rng()),mat,level,2,birth+rng()*.08)
  }
}

// Ponto na casca de um elipsoide (copa), mais denso em cima.
function shell(h,rng,center,rx,ry,inner=.72){
  const az=rng()*tau,y=Math.min(1,-.55+1.6*rng()),r=Math.sqrt(1-y*y),k=inner+(1-inner)*rng()
  return center.clone().add(h.vec(Math.cos(az)*r*rx*k,y*ry*k,Math.sin(az)*r*rx*k))
}

// Folha palmada peltada (embaúba): lobos radiais caídos como guarda-chuva.
function palmate(b,h,rng,center,{lobes=8,radius,mat,level=0,birth=.05,droop=.4}){
  const a0=rng()*tau
  for(let k=0;k<lobes;k++){
    const a=a0+k*tau/lobes+(rng()-.5)*.15,L=radius*(.8+.3*rng())
    b.blade(center,a,L,-L*droop,L*.14,L*.46,mat,level,3,birth,true,.05)
  }
}

// Massa de folhagem (cópia de amazonia.js): lâminas espalhadas num elipsoide,
// mais densas por fora e por cima. n0 no nível 0, n1 nos níveis 1 e 2.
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

// Casco de copa (cópia de amazonia.js): elipsoide irregular fechado no
// material de folha, para a copa ler cheia de longe com poucas faces.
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
    const A=ids[j-1],B2=ids[j]
    for(let i=0;i<sides;i++){
      const i1=(i+1)%sides
      if(B2.length===1){b.triangle(A[i],A[i1],B2[0],level);continue}
      b.triangle(A[i],A[i1],B2[i],level);b.triangle(A[i1],B2[i1],B2[i],level)
    }
  }
}

// Galho grosso em tubo de seis lados (cópia de amazonia.js).
function galho(b,h,rng,base,az,tilt,len,r,mat,level=0,bend=.3,sides=6){
  const path=F.curve(h,base,az,tilt,len,4,bend,rng)
  F.tube(b,h,path,t=>r*(1-.65*t),sides,mat,level,-.2,{cap:false})
  return path
}

// Folha composta pinada (cedro): ráquis com pares de folíolos.
function pinada(b,h,rng,base,az,{len,tilt=1.1,pairs=5,leaflet,width,mat,stalk,level,birth=.06}){
  const path=F.curve(h,base,az,tilt,len,3,.35,rng)
  b.stalk(path,path.map(()=>.006),stalk,level,3,birth)
  for(let i=1;i<=pairs;i++){
    const t=i/(pairs+.3),p=F.along(path,t),d=F.tangent(path,t),a=Math.atan2(d.z,d.x)
    for(const s of [-1,1])b.blade(p,a+s*1.15,leaflet*(.75+.25*t),-leaflet*.12,leaflet*.05,width,mat,level,2,birth+.02)
  }
  return path
}

// ---------------------------------------------------------------- formas

export const shapes={
  // Roseta larga em funil: folhas em calha, as de dentro mais eretas, que
  // fecham o copo central; haste rosa com panícula de brácteas e flor azul.
  bromeliaTanque(b,rng,h,variant,compact){
    const leaf=h.paint(0x6c9450,0x83904c,.22,1)
    const inner=h.paint(0x86a45a,0x95a055,.25,1)
    const scape=h.paint(0xe7a3bd,0xd98aa8,.2,0)
    const bract=h.paint(0xe2558f,0xd04a80,.25,3)
    const blue=h.paint(0x4054c8,0x5a4cc0,.35,3)
    const size=[1,.85,1.12][variant]
    // [alcance, subida, arco, largura, número]: as externas abrem e curvam a
    // ponta; as internas sobem quase retas e fecham o tanque.
    const rings=[[.34,.2,.07,.14,12],[.22,.33,.05,.13,10],[.1,.36,.02,.11,7]]
    for(const [r,[span,rise,arch,width,n]] of rings.entries()){
      const count=compact?Math.ceil(n*.6):n+variant
      for(let i=0;i<count;i++){
        const az=i*tau/count+r*.5+rng()*.2,k=size*(.85+.3*rng())
        b.blade(h.vec(0,.02+r*.015,0),az,span*k,rise*k,arch*k,width*size,r===2?inner:leaf,
          r===0?0:Math.min(2,r),5,-.1+r*.05,true,.45)
      }
    }
    if(variant===2&&compact)return
    // Haste floral ereta com brácteas e panícula no topo.
    const top=[.68,.58,.76][variant]
    const lean=h.direction(rng()*tau).multiplyScalar(.03)
    const path=[h.vec(0,.04,0),h.vec(lean.x*.5,top*.5,lean.z*.5),h.vec(lean.x,top*.85,lean.z)]
    b.stalk(path,[.012,.009,.007],scape,0,5,.35)
    for(let i=0;i<4;i++){
      const p=F.along(path,.25+.18*i)
      b.blade(p,i*2.4,.05,.09,.01,.035,bract,1,2,.4,true,.2)
    }
    const head=path[2]
    const n=compact?5:9+variant*2
    for(let i=0;i<n;i++){
      const t=i/n,az=i*2.39996,y=head.y+t*(top-head.y)*1.6
      const c=h.vec(head.x,y,head.z),reach=.07*(1-t*.7)
      const d=h.direction(az),tip=c.clone().add(h.vec(d.x*reach,.04,d.z*reach))
      b.stalk([c,tip],[.005,.003],scape,1,3,.42)
      b.blade(c,az,reach*1.1,.05,.01,.03,bract,0,2,.45,true,.2)
      if(!compact)b.petal(tip,h.vec(0,1,0),d,.018,blue,2,.55)
    }
  },


  // Cáudice grosso e fibroso, saia de frondes secas e coroa de frondes
  // bipinadas longas, arqueadas.
  samambaiacu(b,rng,h,variant,compact){
    const fiber=h.paint(0x5a3f2a,0x5a3f2a,.02,0)
    const frondM=h.paint(0x4f8a3a,0x6a8a3c,.3,1)
    const rachis=h.paint(0x6b6a35,0x6b5a30,.1,0)
    const dead=h.paint(0x8a6a3e,0x7a5a34,.1,6)
    const crozier=h.paint(0x9a7a45,0x9a7a45,.1,0)
    const H=[4,3.2,5][variant]
    const caudex=H-.9
    const path=F.trunk(b,h,rng,{height:caudex,radius:.21,top:.18,mat:fiber,sides:10,segments:7,wobble:.025,
      lean:.04*variant,ribs:12,ribDepth:.07,flare:.5})
    const top=path[path.length-1]
    // Saia de frondes mortas pendurada sob a coroa.
    const deadN=compact?3:[6,4,8][variant]
    for(let i=0;i<deadN;i++){
      const az=i*tau/deadN+rng()*.4
      frond(b,h,rng,top.clone().add(h.vec(0,-.1,0)),az,{length:1.3+.4*rng(),tilt:2.55+.25*rng(),droop:.2,pairs:compact?5:9,
        pinna:.22,ratio:.22,mat:dead,rachis:dead,level:0,birth:-.2,hang:-.3,spread:1.1})
    }
    const n=compact?12:[20,16,22][variant]
    for(let i=0;i<n;i++){
      const az=i*2.39996+rng()*.3
      const tilt=.3+1.05*(i/n)+rng()*.12
      frond(b,h,rng,top,az,{length:(2.2+.5*rng())*(variant===1?.85:1),tilt,droop:1.15,pairs:compact?10:20,pinna:.6,ratio:.34,
        mat:frondM,rachis,level:0,birth:-.1,hang:-.04,spread:1.3,lobed:!compact,segments:compact?2:6,rachisR:.018})
    }
    // Báculos (frondes novas enroladas) no centro.
    if(!compact)for(let i=0;i<3;i++){
      const az=i*tau/3+rng(),d=h.direction(az)
      const pts=[top.clone()]
      for(let k=1;k<=5;k++){
        const a=k*.7
        pts.push(top.clone().add(h.vec(d.x*.06*Math.sin(a)*k*.4,.08*k*Math.cos(a*.5),d.z*.06*Math.sin(a)*k*.4)))
      }
      b.stalk(pts,pts.map((_,j)=>.02-.002*j),crozier,1,4,.2)
    }
  },

  // Estipe fino e liso, palmito verde, folhas pinadas de folíolos pendentes
  // e cachos de frutos roxo-escuros abaixo do palmito.
  palmitoJucara(b,rng,h,variant,compact){
    const bark=h.paint(0x8f9384,0x8a8b7a,.02,0)
    const shaft=h.paint(0x7a9a4e,0x7f9550,.1,0)
    const leaf=h.paint(0x4f7f3a,0x66843f,.3,1)
    const rachis=h.paint(0x7a8a4a,0x7a8048,.1,0)
    const stalkM=h.paint(0xb07a40,0x9a6a38,.1,0)
    const fruit=h.paint(0x3a1d3e,0x2a1430,.08,4)
    const H=[10,8.6,11.4][variant]
    const stem=H*.8
    const path=F.trunk(b,h,rng,{height:stem,radius:.085,top:.07,mat:bark,sides:7,segments:8,wobble:.006,lean:.012+.01*variant})
    const top=path[path.length-1]
    const crown=top.clone().add(h.vec(0,H*.11,0))
    b.stalk([top,top.clone().lerp(crown,.5),crown],[.1,.095,.075],shaft,0,7,-.2)
    const n=compact?7:[11,9,12][variant]
    for(let i=0;i<n;i++){
      const az=i*2.39996+rng()*.3,tilt=.2+1.25*(i/n)+rng()*.12
      frond(b,h,rng,crown,az,{length:2.5+.4*rng(),tilt,droop:1.2,pairs:compact?14:26,pinna:.7,ratio:.06,
        mat:leaf,rachis,level:0,birth:-.1,hang:-1.05,spread:1.35,segments:compact?2:3,rachisR:.022})
    }
    // Cachos de frutos sob o palmito.
    const bunches=compact?1:2
    for(let c=0;c<bunches;c++){
      const az=rng()*tau+c*Math.PI,d=h.direction(az)
      const base=top.clone().add(h.vec(d.x*.09,-.05-.15*c,d.z*.09))
      const axis=base.clone().add(h.vec(d.x*.35,-.08,d.z*.35))
      b.stalk([base,axis],[.02,.012],stalkM,0,4,.5)
      const ramos=compact?6:12
      for(let r=0;r<ramos;r++){
        const s=axis.clone().lerp(base,r/ramos*.5),a=az+(rng()-.5)*2.2,e=h.direction(a)
        const end=s.clone().add(h.vec(e.x*.18,-.45-.15*rng(),e.z*.18))
        b.stalk([s,end],[.005,.003],stalkM,0,3,.55)
        const berries=compact?3:7
        for(let k=0;k<berries;k++)F.berry(b,h,s.clone().lerp(end,.25+.75*k/berries).add(h.vec(.012,0,0)),k%3?.016:.03,fruit,k%3?2:0,.62)
      }
    }
  },

  // Tronco curto, copa arredondada e densa que, na floração, fica coberta
  // de flores roxas por fora.
  quaresmeira(b,rng,h,variant,compact){
    const bark=h.paint(0x6b5a48,0x6b5a48,.02,0)
    const leaf=h.paint(0x3f6b35,0x557a3a,.25,1)
    const purple=h.paint(0x7d3fa6,0x6c3596,.3,3)
    const H=[9,7.6,10.4][variant]
    const stem=H*.3
    const path=F.trunk(b,h,rng,{height:stem,radius:.17,top:.13,mat:bark,sides:7,segments:4,wobble:.04,lean:.03})
    const top=path[path.length-1]
    const rx=H*[.42,.38,.36][variant],ry=H*.33
    const center=top.clone().add(h.vec(0,ry*.95,0))
    // Pernadas que sobem da forquilha até dentro da copa.
    const limbs=compact?5:7
    for(let i=0;i<limbs;i++){
      const az=i*tau/limbs+rng()*.5
      const p=F.branch(b,h,rng,top,az,.5+.3*rng(),Math.hypot(rx,ry)*.6,.08,bark,0,.25)
      if(!compact)F.branch(b,h,rng,F.along(p,.5),az+.8,.9,rx*.4,.035,bark,1,.2)
    }
    // Miolo escuro fecha a copa por dentro; folhas na casca e flores por fora.
    for(let k=0;k<(compact?25:50);k++){
      const p=shell(h,rng,center,rx*.7,ry*.7,.3)
      tuft(b,h,rng,p,{count:5,length:.6,width:.3,mat:leaf,level:0})
    }
    const count=compact?120:270
    for(let k=0;k<count;k++){
      const p=shell(h,rng,center,rx,ry,.78)
      const out=p.clone().sub(center).normalize()
      const lvl=k%2?1:0
      tuft(b,h,rng,p,{count:compact?4:5,length:.5,width:.22,mat:leaf,level:lvl})
      // Flores por fora da copa, viradas para cima e para fora.
      if(out.y>-.35&&rng()<.72){
        const q=p.clone().addScaledVector(out,.14)
        const flowers=compact?2:4
        for(let f=0;f<flowers;f++){
          const c=q.clone().add(h.vec((rng()-.5)*.4,(rng()-.3)*.25,(rng()-.5)*.4))
          const n=out.clone().add(h.vec(0,.6,0)).normalize()
          const d=h.vec().crossVectors(n,h.vec(rng()-.5,0,rng()-.5)).normalize()
          for(let pe=0;pe<3;pe++){
            const dd=d.clone().applyAxisAngle(n,pe*tau/3)
            b.petal(c,dd,n,.15,purple,f<2?0:1,.5,c,f<2)
          }
        }
      }
    }
  },

  // Pioneira de tronco claro anelado, poucos galhos em candelabro e folhas
  // palmadas grandes nas pontas, de verso prateado.
  embauba(b,rng,h,variant,compact){
    const bark=h.paint(0xc8c4b4,0xbdb8a6,.02,0)
    const petiole=h.paint(0x9a8a5c,0x8a7a50,.1,0)
    const green=h.paint(0x7f9478,0x8e9a7c,.3,1)
    const silver=h.paint(0xd0d6cc,0xc4cabd,.3,1)
    const H=[9,7.6,10.8][variant]
    const stem=H*.74
    const segs=18,path=[]
    const lean=h.direction(rng()*tau)
    for(let j=0;j<=segs;j++){
      const t=j/segs,off=(.03+.02*variant)*stem*t*t
      path.push(h.vec(lean.x*off,t*stem,lean.z*off))
    }
    F.tube(b,h,path,t=>.14-.07*t,7,bark,0,-.2,{cap:false,shade:t=>Math.round(t*segs)%2?.72:1.04})
    const top=path[segs]
    const tips=[top]
    const arms=compact?3:[4,3,5][variant]
    for(let i=0;i<arms;i++){
      const az=i*tau/arms+rng()*.6,t=.68+.22*rng()
      const s=F.along(path,t)
      const len=H*(.22+.06*rng())
      const p=F.curve(h,s,az,1.25,len,4,-1.05,rng)
      b.stalk(p,p.map((_,j)=>.07*(1-.5*j/p.length)),bark,0,5,-.2,p[0])
      tips.push(p[p.length-1])
    }
    for(const tip of tips){
      const leaves=compact?4:7
      for(let k=0;k<leaves;k++){
        const az=k*tau/leaves+rng()*.4,tilt=.6+.7*rng()
        const pet=F.curve(h,tip,az,tilt,.55+.2*rng(),2,.2,rng)
        b.stalk(pet,pet.map(()=>.012),petiole,k%2?1:0,3,-.05)
        const mat=rng()<.42?silver:green
        palmate(b,h,rng,pet[2],{lobes:compact?6:9,radius:.5,mat,level:k%2?1:0,birth:0,droop:.45-.25*(mat===silver)})
      }
      // Ponta do ramo: folha nova em pé, prateada.
      b.blade(tip,rng()*tau,.06,.3,.02,.08,silver,1,3,.1,true,.2)
    }
  },

  // Tronco reto e alto, galhos só no alto, curvados para cima nas pontas,
  // com tufos de ramos de folhas pontudas: copa em taça. Variante 2 é jovem
  // e cônica.
  araucaria(b,rng,h,variant,compact){
    const bark=h.paint(0x6e5544,0x6a5242,.02,0)
    const needle=h.paint(0x2f4d2c,0x3c5531,.2,1)
    const sprig=h.paint(0x355a31,0x40593a,.15,9)
    const young=variant===2
    const H=[18,15.5,10][variant]
    const path=F.trunk(b,h,rng,{height:H*.97,radius:young?.2:.36,top:young?.05:.13,mat:bark,sides:8,segments:8,wobble:.008,lean:.01})
    // Ramos com tufos de folhas ao longo do terço final.
    const tufts=(p,from,count,len,lvl)=>{
      for(let k=0;k<count;k++){
        const t=from+(1-from)*(k+.5)/count,s=F.along(p,t),d=F.tangent(p,t)
        const az=Math.atan2(d.z,d.x)+(k%2?.7:-.7)+(rng()-.5)*.4
        const q=F.curve(h,s,az,.45+.35*rng(),len*(.75+.4*rng()),2,-.1,rng)
        b.stalk(q,[.1,.09,.05],sprig,lvl,4,-.1,q[0])
        if(!compact)tuft(b,h,rng,q[2],{count:5,length:.16,width:.025,mat:needle,level:2,birth:0})
      }
      const end=p[p.length-1]
      const q=[end,end.clone().add(h.vec(0,len*.6,0))]
      b.stalk(q,[.07,.035],sprig,lvl,5,-.1)
    }
    if(young){
      const whorls=compact?6:9
      for(let w=0;w<whorls;w++){
        const t=w/whorls,y=1.4+t*(H*.92-1.4),s=F.along(path,y/(H*.97))
        const len=3.2*(1-t)+.5,n=5
        for(let i=0;i<n;i++){
          const az=i*tau/n+w*.7+rng()*.3
          const p=F.curve(h,s,az,1.4+.1*(1-t),len,3,-.35,rng)
          b.stalk(p,[.06,.045,.03,.02],bark,0,4,-.2,p[0])
          tufts(p,.35,Math.max(2,Math.round(len*2.2)),.65,w%2?1:0)
        }
      }
      const apex=path[path.length-1]
      b.stalk([apex,apex.clone().add(h.vec(0,.6,0))],[.07,.03],sprig,0,5,-.1)
      return
    }
    // Verticilos: os de baixo longos e quase horizontais, virando para cima
    // só na ponta; os de cima curtos. As pontas terminam quase no mesmo
    // plano e a copa fica achatada, em taça.
    const whorls=compact?6:8
    const base=H*.72
    for(let w=0;w<whorls;w++){
      const t=w/(whorls-1),y=base+t*(H*.93-base),s=F.along(path,y/(H*.97))
      const n=w===whorls-1?4:5+(w%2)
      const len=H*(.39-.31*t)*(.9+.15*rng())
      for(let i=0;i<n;i++){
        const az=i*tau/n+w*1.1+rng()*.4
        const p=F.curve(h,s,az,1.75-.3*t,len,5,-1.3+.6*t,rng)
        b.stalk(p,p.map((_,j)=>.12*(1-.65*j/(p.length-1))),bark,0,5,-.2,p[0])
        tufts(p,.5,compact?4:8,.85,0)
      }
    }
    // Restos de galhos secos no fuste.
    if(!compact)for(let i=0;i<3;i++){
      const s=F.along(path,.42+.08*i)
      F.branch(b,h,rng,s,rng()*tau,1.8,.6,.04,bark,1,.1)
    }
  },

  // Erva de sub-bosque: caules suculentos avermelhados, folhas grandes
  // assimétricas e cachos de flores rosas.
  begonia(b,rng,h,variant,compact){
    const stem=h.paint(0xa4533f,0x9a4a3a,.15,0)
    const leaf=h.paint(0x3b6a34,0x4d7038,.3,1)
    const dark=h.paint(0x5a3a3a,0x5a3a3a,.3,1)
    const pink=h.paint(0xf27aa4,0xe86a98,.35,3)
    const H=[.45,.36,.54][variant]
    const stems=compact?3:4+variant
    for(let s=0;s<stems;s++){
      const az=s*2.39996+rng()*.5,d=h.direction(az)
      const base=h.vec(d.x*.03,0,d.z*.03)
      const sh=H*(.55+.25*rng())
      const p=F.curve(h,base,az,.2+.15*rng(),sh,3,-.05,rng)
      b.stalk(p,[.012,.01,.008,.006],stem,0,4,-.2)
      const leaves=compact?2:3
      for(let k=0;k<leaves;k++){
        const t=.35+.3*k,node=F.along(p,t),la=az+(k%2?1.2:-1.2)+(rng()-.5)*.5
        const pet=F.curve(h,node,la,1.0,.05,2,.2,rng)
        b.stalk(pet,[.004,.004,.003],stem,1,3,-.05)
        const L=H*(.42+.12*rng())*(1-.15*k),side=k%2?1:-1
        // Lâmina torta: a nervura curva para um lado e um lobo basal maior do outro.
        b.blade(pet[2],la,L,-L*.12,L*.15,L*.7,leaf,0,5,-.05,true,.35*side)
        b.blade(pet[2],la-side*.75,L*.45,-L*.05,L*.06,L*.45,k===1?dark:leaf,1,3,-.05,true,0)
      }
      if(s<(compact?1:2+variant)){
        // Pedúnculo que sai e pende: cacho de flores rosas caído.
        const top=p[p.length-1],mid=top.clone().add(h.vec(d.x*.07,.04,d.z*.07)),pd=mid.clone().add(h.vec(d.x*.04,-.04,d.z*.04))
        b.stalk([top,mid,pd],[.004,.0035,.003],pink,0,3,.4)
        const fl=compact?4:9
        for(let f=0;f<fl;f++){
          const a=f*2.39996,e=h.direction(a),c=pd.clone().add(h.vec(e.x*.04,-.05*rng(),e.z*.04))
          const n=h.vec(0,.3,0).add(e).normalize()
          b.petal(c,h.vec(0,-1,0).add(e.clone().multiplyScalar(.4)).normalize(),n,.03,pink,f<3?0:1,.5)
          b.petal(c,h.vec(0,1,0).add(e.clone().multiplyScalar(.4)).normalize(),n,.03,pink,f<3?0:1,.5)
        }
      }
    }
  },

  // Touceira de pseudocaules com folhas de bananeira estreita (como a
  // helicônia pendente) e inflorescência ERETA acima das folhas: raque
  // vermelha em zigue-zague curto e brácteas em dístico, barquinhos
  // alternados num só plano, abertos para cima (H. velloziana, H. farinosa).
  heliconiaEreta(b,rng,h,variant,compact){
    const stem=h.paint(0x58783a,0x6a7a3c,.1,0)
    const leaf=h.paint(0x3f7a35,0x5d8436,.28,1)
    const red=h.paint(0xd8271c,0xc4221a,.25,3)
    const tipM=h.paint(0xe8b23a,0xd8a030,.25,3)
    const flower=h.paint(0xf0e070,0xe0cc60,.3,3)
    const H=[2.4,2.1,2.7][variant]
    const shoots=compact?3:4+variant
    const tops=[]
    for(let s=0;s<shoots;s++){
      const az=s*2.39996+rng()*.4,r=.06+.12*rng(),d=h.direction(az)
      const base=h.vec(d.x*r,0,d.z*r)
      const sh=H*(.4+.14*rng())
      const top=base.clone().add(h.vec(d.x*sh*.06,sh,d.z*sh*.06))
      b.stalk([base,base.clone().lerp(top,.5),top],[.035,.03,.024],stem,0,5,-.2)
      tops.push({top,az})
      const leaves=compact?2:3
      for(let k=0;k<leaves;k++){
        const la=az+k*2.3+(rng()-.5)*.6
        const pet=F.curve(h,top,la,.2+.15*k,H*.12,2,.1,rng)
        b.stalk(pet,pet.map(()=>.014),stem,0,3,-.1)
        const L=H*(.46+.1*rng())*(1-k*.12)
        b.blade(pet[2],la,L*.5,L*.8,L*.1,L*.22,leaf,0,6,-.05+k*.05,true,.12)
      }
    }
    const nf=compact?1:[2,1,3][variant]
    for(let f=0;f<nf;f++){
      const {top,az}=tops[f%tops.length]
      const plane=az+1.3+rng()*.6,side=h.direction(plane),lean=h.direction(az)
      // Pedúnculo que passa por cima das folhas.
      const p0=top.clone().add(h.vec(lean.x*.04,H*.3,lean.z*.04))
      b.stalk([top,top.clone().lerp(p0,.5),p0],[.02,.017,.014],stem,0,4,.3)
      const n=compact?5:[7,6,8][variant]
      const Lr=[.4,.32,.46][variant]
      const path=[p0]
      for(let k=1;k<=n;k++){
        const z=(k%2?1:-1)*.018
        path.push(p0.clone().add(h.vec(side.x*z+lean.x*.02*k/n,Lr*k/n,side.z*z+lean.z*.02*k/n)))
      }
      b.stalk(path,path.map((_,j)=>.012*(1-.45*j/path.length)),red,0,4,.35)
      for(let k=1;k<=n;k++){
        const node=path[k],t=k/n,s=k%2?plane:plane+Math.PI
        const span=.1*(1-.45*t)+.03,rise=span*1.25
        // Bráctea em barquinho, ponta amarelada e flores saindo de dentro.
        b.blade(node,s,span,rise,.012,.06*(1-.35*t),red,0,3,.38,true,.35)
        const dd=h.direction(s)
        const q=node.clone().add(h.vec(dd.x*span*.85,rise*.85,dd.z*span*.85))
        b.blade(q,s,span*.25,rise*.25,.003,.04*(1-.35*t),tipM,1,2,.4,true,.3)
        if(!compact)b.blade(node.clone().add(h.vec(dd.x*span*.3,rise*.4,dd.z*span*.3)),s,span*.35,rise*.55,.004,.012,flower,2,2,.42,true,.2)
      }
    }
  },

  // Arvoreta de sub-bosque: tronco claro e fino, copa densa e oblonga de
  // folhas coriáceas verde-escuras; frutinhos vermelho-arroxeados em grupos.
  ervaMate(b,rng,h,variant,compact){
    const bark=h.paint(0x8a8274,0x847c6e,.02,0)
    const leaf=h.paint(0x2f5a2c,0x46602f,.2,1)
    const dark=h.paint(0x22442a,0x324a28,.15,1)
    const fruit=h.paint(0x7a1e2e,0x5a1428,.1,4)
    const H=[8,6.8,9.2][variant]
    const stem=H*[.3,.26,.34][variant]
    const path=F.trunk(b,h,rng,{height:stem,radius:.16,top:.11,mat:bark,sides:7,segments:4,wobble:.03,lean:.03})
    const top=path[path.length-1]
    const rx=H*[.24,.27,.22][variant],ry=(H-stem)*.48
    const center=top.clone().add(h.vec(0,ry*.95,0))
    const limbs=compact?4:6
    for(let i=0;i<limbs;i++){
      const az=i*tau/limbs+rng()*.5
      F.branch(b,h,rng,top,az,.35+.3*rng(),ry*1.1,.06,bark,0,.2)
    }
    casco(b,h,rng,center,{rx:rx*.85,ry:ry*.88,mat:dark,sides:compact?7:10,rings:compact?3:5,rough:.25})
    massa(b,h,rng,center,{rx,ry,n0:compact?40:90,n1:compact?0:80,len:.32,width:.16,mat:leaf,mat2:dark,spread:1.3})
    if(!compact)for(let k=0;k<40;k++){
      const p=shell(h,rng,center,rx*.98,ry*.98,.9)
      tuft(b,h,rng,p,{count:4,length:.12,width:.05,mat:leaf,level:2})
    }
    const nf=compact?6:16
    for(let k=0;k<nf;k++){
      const p=shell(h,rng,center,rx*1.02,ry,.95)
      for(let f=0;f<3;f++)F.berry(b,h,p.clone().add(h.vec((rng()-.5)*.06,-.02*f,(rng()-.5)*.06)),.012,fruit,f?2:1,.65)
    }
  },

  // Árvore de tronco grosso e tortuoso, casca escura, galhos fortes e copa
  // larga, densa e irregular, verde-escura.
  imbuia(b,rng,h,variant,compact){
    const bark=h.paint(0x5a4a3c,0x54463a,.02,0)
    const leaf=h.paint(0x34552c,0x4a5a30,.2,1)
    const dark=h.paint(0x243e22,0x34442a,.15,1)
    const H=[18,15.5,20][variant]
    const fuste=H*[.36,.32,.4][variant]
    const r0=[.55,.48,.62][variant]
    const path=F.trunk(b,h,rng,{height:fuste,radius:r0,top:r0*.7,lean:.05,segments:6,wobble:.035,mat:bark,sides:9,flare:.3})
    const top=path[path.length-1]
    const crown=H-fuste,R=H*[.32,.3,.3][variant]
    const nb=compact?4:[5,4,6][variant]
    const clumps=[]
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.7
      const tilt=.55+.35*rng()
      const len=Math.hypot(R*.8,crown*.4)*(.8+.3*rng())
      const bp=galho(b,h,rng,F.along(path,.85+.15*rng()),az,tilt,len,r0*.45,bark,0,.35)
      clumps.push({c:bp[bp.length-1].clone().add(h.vec(0,crown*.08,0)),r:R*(.34+.1*rng())})
      const sp=galho(b,h,rng,F.along(bp,.5),az+(rng()<.5?-1:1)*(.7+.4*rng()),tilt+.15,len*.55,r0*.18,bark,1,.25,5)
      clumps.push({c:sp[sp.length-1].clone().add(h.vec(0,crown*.06,0)),r:R*.26})
    }
    clumps.push({c:top.clone().add(h.vec(0,crown*.55,0)),r:R*.5,big:true})
    for(const {c,r,big} of clumps){
      const ry=big?crown*.32:crown*.24
      casco(b,h,rng,c,{rx:r*.85,ry:ry*.85,mat:dark,sides:compact?7:9,rings:compact?3:4,rough:.35})
      massa(b,h,rng,c,{rx:r,ry,n0:Math.round((compact?1.4:3)*r*ry),n1:compact?0:Math.round(2*r*ry),len:1.1,width:.6,mat:leaf,mat2:dark})
    }
  },

  // Conífera de folhas estreitas: tronco reto até a ponta, ramos curtos e
  // densos em espiral e copa de cônica (jovem) a arredondada, sem os
  // verticilos longos e a taça da araucária.
  pinheiroBravo(b,rng,h,variant,compact){
    const bark=h.paint(0x6a5444,0x664f40,.02,0)
    const needle=h.paint(0x2e4f30,0x3e5634,.2,1)
    const dark=h.paint(0x223c26,0x30462c,.15,1)
    const sprig=h.paint(0x345836,0x40583a,.15,9)
    const H=[12,10,13.5][variant]
    const wide=[1,.82,1.12][variant]
    const path=F.trunk(b,h,rng,{height:H*.94,radius:[.24,.2,.27][variant],top:.04,mat:bark,sides:7,segments:7,wobble:.012,lean:.015})
    const nbr=compact?14:30
    for(let i=0;i<nbr;i++){
      const t=i/nbr,y=H*(.24+.64*t),s=F.along(path,y/(H*.94))
      const len=(H*.28*wide*Math.pow(1-t,.85)+.4)*(.85+.25*rng())
      const az=i*2.39996+rng()*.3
      const p=F.curve(h,s,az,1.25+.15*rng(),len,3,-.3,rng)
      b.stalk(p,p.map((_,j)=>.06*(1-.7*j/(p.length-1))),bark,i%2?1:0,4,-.2,p[0])
      if(!compact)for(let k=0;k<4;k++){
        const u=.4+.6*k/3,q=F.along(p,u),d=F.tangent(p,u)
        const a=Math.atan2(d.z,d.x)+(k%2?.6:-.6)
        const e=F.curve(h,q,a,.9,.35,2,-.1,rng)
        b.stalk(e,[.02,.015,.008],sprig,2,3,-.1)
        tuft(b,h,rng,e[2],{count:6,length:.1,width:.012,mat:needle,level:2,birth:0})
      }
    }
    // Massa densa: três camadas empilhadas, mais largas embaixo.
    for(const [y,rx,ry] of [[.42,.26,.2],[.62,.2,.17],[.8,.12,.13]]){
      const c=F.along(path,y/.94)
      casco(b,h,rng,c,{rx:H*rx*wide*.85,ry:H*ry*.9,mat:dark,sides:compact?7:9,rings:compact?3:4,rough:.3})
      massa(b,h,rng,c,{rx:H*rx*wide,ry:H*ry,n0:compact?25:50,n1:compact?0:50,len:.6,width:.22,mat:needle,mat2:dark,spread:1.3})
    }
    const apex=path[path.length-1]
    b.stalk([apex,apex.clone().add(h.vec(0,.5,0))],[.05,.02],sprig,0,4,-.1)
  },

  // Emergente: fuste reto, cilíndrico e muito alto, sapopemas baixas e copa
  // ampla em guarda-chuva; pixídios lenhosos ("cachimbo de macaco") sob a copa.
  jequitibaRosa(b,rng,h,variant,compact){
    const bark=h.paint(0x7a6656,0x74604f,.02,0)
    const leaf=h.paint(0x4a6e2e,0x6a7a34,.22,1)
    const dark=h.paint(0x34522a,0x4a5a2a,.15,1)
    const wood=h.paint(0x7a5a3a,0x6a4c30,.05,4)
    const H=[35,32,38][variant]
    const fuste=H*[.64,.6,.66][variant]
    const r0=[1.1,.95,1.25][variant]
    const path=F.trunk(b,h,rng,{height:fuste,radius:r0,top:r0*.55,lean:.008,segments:5,wobble:.004,mat:bark,sides:10,flare:.45})
    const top=path[path.length-1]
    const R=H*[.32,.3,.34][variant],crown=H-fuste
    const nb=compact?5:[6,6,7][variant]
    const clumps=[]
    galho(b,h,rng,top,rng()*tau,.12,crown*.45,r0*.4,bark,0,0)
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5
      const tilt=1+.2*rng()
      const len=R/Math.sin(tilt)*(.85+.25*rng())
      const bp=galho(b,h,rng,F.along(path,.93+.07*rng()),az,tilt,len,r0*.38,bark,0,.25)
      clumps.push({c:bp[bp.length-1].clone().add(h.vec(0,crown*.12,0)),r:R*.34})
      const sp=galho(b,h,rng,F.along(bp,.5),az+(rng()-.5)*1.4,tilt-.3,len*.5,r0*.15,bark,0,.2,5)
      clumps.push({c:sp[sp.length-1].clone().add(h.vec(0,crown*.1,0)),r:R*.28})
    }
    clumps.push({c:top.clone().add(h.vec(0,crown*.58,0)),r:R*.55,big:true})
    for(const {c,r,big} of clumps){
      const ry=big?crown*.3:crown*.22
      casco(b,h,rng,c,{rx:r*.85,ry:ry*.85,mat:dark,sides:compact?7:10,rings:compact?3:5,bottom:.35})
      massa(b,h,rng,c,{rx:r,ry,n0:Math.round((compact?1.2:2.6)*r*ry*(big?1.3:1)),n1:compact?0:Math.round(1.5*r*ry),
        len:1.5,width:1,mat:leaf,mat2:dark,flat:.15})
      if(!compact&&!big)for(let f=0;f<3;f++){
        const p=c.clone().add(h.vec((rng()-.5)*r*.8,-ry*.65,(rng()-.5)*r*.8))
        const q=p.clone().add(h.vec(0,-.09,0))
        b.stalk([p,q],[.018,.035],wood,2,6,.6)
        b.stalk([q,q.clone().add(h.vec(0,-.012,0))],[.042,.03],wood,2,6,.62)
      }
    }
  },

  // Caducifólio de fuste reto e copa aberta em guarda-chuva, com folhas
  // compostas pinadas grandes nas pontas e cápsulas lenhosas que abrem em
  // estrela de cinco valvas.
  cedro(b,rng,h,variant,compact){
    const bark=h.paint(0x7a6a5a,0x746452,.02,0)
    const leaf=h.paint(0x4f7a32,0x7a8a3a,.25,1)
    const dark=h.paint(0x3a5e28,0x5a6a2c,.18,1)
    const stalk=h.paint(0x6a6a34,0x6a6430,.1,0)
    const caps=h.paint(0x6a4a2e,0x5e4228,.05,4)
    const H=[25,22,27][variant]
    const fuste=H*[.55,.5,.58][variant]
    const r0=[.7,.6,.78][variant]
    const path=F.trunk(b,h,rng,{height:fuste,radius:r0,top:r0*.6,lean:.015,segments:5,wobble:.008,mat:bark,sides:9,flare:.25})
    const top=path[path.length-1]
    const R=H*[.3,.28,.32][variant],crown=H-fuste
    const nb=compact?4:[5,5,6][variant]
    const tips=[]
    galho(b,h,rng,top,rng()*tau,.15,crown*.5,r0*.35,bark,0,0)
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.6
      const tilt=.8+.25*rng()
      const len=R/Math.sin(tilt)*(.85+.2*rng())
      const bp=galho(b,h,rng,F.along(path,.9+.1*rng()),az,tilt,len,r0*.35,bark,0,.3)
      tips.push(bp[bp.length-1],F.along(bp,.6))
      const sp=galho(b,h,rng,F.along(bp,.45),az+(rng()<.5?-1:1)*(.6+.4*rng()),tilt-.2,len*.45,r0*.12,bark,1,.2,5)
      tips.push(sp[sp.length-1])
    }
    tips.push(top.clone().add(h.vec(0,crown*.62,0)))
    for(const [i,c] of tips.entries()){
      const cc=c.clone().add(h.vec(0,crown*.06,0))
      massa(b,h,rng,cc,{rx:R*.22,ry:crown*.14,n0:compact?8:14,n1:compact?0:10,len:1.2,width:.6,mat:leaf,mat2:dark,flat:.2,spread:.9})
      if(compact)continue
      for(let k=0;k<5;k++){
        const az=k*tau/5+rng()*.6,p=cc.clone().add(h.vec(Math.cos(az)*R*.12,(rng()-.3)*crown*.08,Math.sin(az)*R*.12))
        pinada(b,h,rng,p,az,{len:.7,pairs:5,leaflet:.14,width:.045,mat:leaf,stalk,level:k<2?1:2})
      }
      if(i%2===0)for(let k=0;k<2;k++){
        const p=cc.clone().add(h.vec((rng()-.5)*R*.3,-crown*.1,(rng()-.5)*R*.3))
        F.berry(b,h,p,.035,caps,1,.7,1.6)
        const lo=p.clone().add(h.vec(0,-.05,0))
        for(let v=0;v<5;v++)b.blade(lo,v*tau/5+rng()*.2,.045,-.02,.005,.022,caps,2,2,.72)
      }
    }
  }
}

export const communities={
  subBosqueAtlantico:community(1.2,.85,.06,.6,.06,['bromeliaTanque','heliconiaEreta','begonia','samambaiacu']),
  bordaDeMata:community(2.4,.72,.2,.45,.14,['embauba','quaresmeira','palmitoJucara','heliconiaEreta']),
  // Floresta Ombrófila Mista: araucária emergente, imbuia e pinheiro-bravo no
  // dossel, erva-mate e xaxim no sub-bosque.
  mataDeAraucaria:community(2.8,.62,.08,.75,.12,['araucaria','imbuia','pinheiroBravo','ervaMate','samambaiacu','bromeliaTanque'])
}
