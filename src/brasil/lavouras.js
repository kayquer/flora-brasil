import {profile,community,species,hybrid} from './perfil.js'
import * as F from './formas.js'

// Lavouras brasileiras: cana, soja, milho safrinha, feijão, amendoim, arroz
// irrigado, algodão e mandioca. Contrato em src/brasil/LEIA-ME.md.
// Na flora brasileira 'winter' é a seca: a cor madura (segundo argumento de
// paint) é a da lavoura seca ou no ponto de colheita.

const tau=Math.PI*2
const B='lavouras',H='lavoura'

export const profiles={
  canaDeAcucar:profile(B,'Cana-de-açúcar',H,3.5,1.5,.55,.12,7,16,0x5c8f3c,0xb3a25e,false,
    {rowSpacing:1.5,spacing:.95,evergreen:true}),
  // blooms:false nas leguminosas e no algodão: com blooms o motor só mostra
  // vagens/capulhos (órgão 4) depois da floração, e a vagem é o traço.
  soja:profile(B,'Soja',H,.9,.5,.16,.14,2.8,7,0x4f7f30,0xcfb146,false,
    {rowSpacing:.5,spacing:.22,annual:true}),
  // Rótulo 'Milho': a mesma planta aparece na safrinha e na roça familiar.
  // spacing .4: o motor espalha as plantas numa grade de lado spacing, então
  // ele vale a raiz da área por planta (~60 mil plantas/ha).
  milhoSafrinha:profile(B,'Milho',H,2.2,.75,.2,.2,4.8,10.5,0x3f7a30,0xc6aa62,false,
    {rowSpacing:.75,spacing:.4,annual:true}),
  feijao:profile(B,'Feijão-carioca',H,.45,.45,.14,.15,2.4,6,0x4e7d2f,0xc9b467,false,
    {rowSpacing:.45,spacing:.24,annual:true}),
  amendoim:profile(B,'Amendoim',H,.3,.5,.16,.12,2.2,5.5,0x4d8235,0xb8a75a,true,
    {rowSpacing:.5,spacing:.3,annual:true}),
  arrozIrrigado:profile(B,'Arroz irrigado','arrozal',.9,.25,.08,.35,2.6,6.5,0x5f9438,0xd5ad4a,false,
    {rowSpacing:.25,spacing:.2,annual:true,earth:0x3c3225}),
  algodao:profile(B,'Algodão',H,1.3,.8,.25,.1,3.4,8.5,0x467a2e,0x9a5a38,false,
    // Algodão de segunda safra: colhido de julho a setembro, em plena seca,
    // depois da desfolha. Fica na seca sem folha e com parte dos capulhos.
    {rowSpacing:.8,spacing:.33,evergreen:false}),
  mandioca:profile(B,'Mandioca',H,2,1,.45,.08,4.5,11,0x3d6b33,0x9a9446,false,
    {rowSpacing:1,spacing:.8,woody:true,evergreen:false}),
  // Rasteira anual do trio milho-feijão-abóbora: ramas de 3 a 4 m cobrem o
  // chão entre o milho. blooms:false pelo mesmo motivo das leguminosas
  // (o fruto no chão é o traço).
  abobora:profile(B,'Abóbora',H,.5,3,1.1,.06,3.5,9,0x4f7f34,0xb0a058,false,
    {rowSpacing:3,spacing:2.7,annual:true})
}

export const taxa={
  canaDeAcucar:hybrid('Saccharum spp.'),
  soja:species('Glycine max'),
  milhoSafrinha:species('Zea mays'),
  feijao:species('Phaseolus vulgaris'),
  amendoim:species('Arachis hypogaea'),
  arrozIrrigado:species('Oryza sativa'),
  algodao:species('Gossypium hirsutum'),
  mandioca:species('Manihot esculenta'),
  abobora:species('Cucurbita moschata')
}

// ---------------------------------------------------------------- ajudantes

// Folha com comprimento e inclinação (rad acima da horizontal).
function lamina(b,h,base,az,length,tilt,width,mat,level,birth,{arch=.12,droop=0,segments=4,fold=true,bow=.1}={}){
  b.blade(base,az,length*Math.cos(tilt),length*(Math.sin(tilt)-droop),length*arch,width,mat,level,segments,birth,fold,bow)
}

// Folha trifoliolada (soja, feijão): pecíolo e três folíolos.
function trifolio(b,h,node,az,{petiole,leaf,width,mat,stem,level,birth=.05,lift=.6,droop=.05,tilt=.1,fold=true}){
  const d=h.direction(az)
  const tip=h.step(node,d,petiole*Math.cos(lift),petiole*Math.sin(lift))
  b.stalk([node,tip],[.0028,.002],stem,level,3,birth)
  const seg=level===2?3:4
  lamina(b,h,tip,az,leaf,tilt,width,mat,level,birth,{arch:.1,droop,segments:seg,fold})
  for(const s of [-1,1])lamina(b,h,tip,az+s*1.45,leaf*.82,tilt-.2,width*.88,mat,level,birth,{arch:.1,droop,segments:seg,fold})
  return tip
}

// Vagem roliça: estalo fino com raios por anel; `beads` marca os grãos.
function vagem(b,h,base,tip,width,mat,level,birth,beads=3){
  const pts=[],radii=[]
  const n=beads*2+2
  for(let j=0;j<=n;j++){
    const t=j/n
    pts.push(base.clone().lerp(tip,t).add(h.vec(0,-Math.sin(t*Math.PI)*width*.6,0)))
    const bead=j%2?1:.82
    radii.push(j===0||j===n?width*.2:width*bead*Math.pow(Math.sin(t*Math.PI),.35))
  }
  b.stalk(pts,radii,mat,level,4,birth,base)
}

// Vagem chata e curva (feijão), com riscos transversais no nível perto.
function vagemChata(b,h,base,az,length,width,mat,stripe,level,birth,curl=.5){
  const path=F.curve(h,base,az,2.3,length,5,curl)
  F.tube(b,h,path,(t,a)=>{
    const w=width*Math.pow(Math.sin(Math.PI*(.04+.92*t)),.45)
    const c=Math.cos(a),s=Math.sin(a)
    return w/Math.sqrt(c*c+(s/.32)*(s/.32))
  },6,mat,level,birth)
  if(!stripe)return
  for(let k=1;k<6;k++){
    const p=F.along(path,k/6.2),d=F.tangent(path,k/6.2)
    const side=h.vec(-d.z,0,d.x).normalize().multiplyScalar(width*.95)
    b.thread(p.clone().add(side).addScaledVector(d,-width*.4),p.clone().sub(side).addScaledVector(d,width*.4),
      width*.22,az,stripe,2,birth)
  }
}

// Colmo com nós: anéis inchados e escurecidos a cada entrenó.
function colmo(b,h,path,radius,top,mat,level,per=3){
  const n=path.length-1
  F.tube(b,h,path,(t,a)=>{
    const j=Math.round(t*n),node=j%per===0
    return (radius+(top-radius)*t)*(node?1.16:j%per===1?.96:1)
  },6,mat,level,-.2,{shade:t=>{const j=Math.round(t*n);return j%per===0?.62:1}})
}

// Caminho com pontos uniformes de `base` subindo com inclinação e curva.
function haste(h,base,az,tilt,length,segments,bend=0,rng=null){
  return F.curve(h,base,az,tilt,length,segments,bend,rng)
}

// Folha palmada: pecíolo e lobos em leque (algodão, mandioca).
function palmada(b,h,rng,node,az,{petiole,lift,lobes,length,width,spread,mat,stem,level,birth=.05,droop=.12,stemRadius=.002}){
  const path=F.curve(h,node,az,Math.PI/2-lift,petiole,3,.25,rng)
  b.stalk(path,path.map((_,j)=>stemRadius*(1-.4*j/3)),stem,level,3,birth)
  const tip=path[path.length-1]
  for(let i=0;i<lobes;i++){
    const u=lobes>1?i/(lobes-1)-.5:0
    const len=length*(1-Math.abs(u)*.75)
    lamina(b,h,tip,az+u*spread*2,len,-.05-Math.abs(u)*.2,width,mat,level,birth,{arch:.14,droop,segments:level===2?3:4})
  }
  return tip
}

// ------------------------------------------------------------------ formas

export const shapes={
  // Touceira de colmos grossos com nós marcados, folhas longas arqueadas no
  // terço de cima e palha seca pendurada na parte de baixo.
  canaDeAcucar(b,rng,h,variant,compact){
    const culmColor=[[0xb3a54e,0xa99456],[0x86566a,0x8a6a5c],[0x9aa64c,0xa49a58]][variant]
    const culm=h.paint(culmColor[0],culmColor[1],.08,0)
    const leaf=h.paint(0x4f8a37,0x8e9a4c,.75,1)
    const young=h.paint(0x6aa046,0x9aa556,.8,9)
    const straw=h.paint(0xb59c6a,0xa58a5c,.5,6)
    const count=compact?6:[11,8,14][variant]
    const tall=[3.05,2.75,3.25][variant]
    for(let c=0;c<count;c++){
      const r=.05+.2*Math.sqrt(rng()),a=rng()*tau
      const base=h.vec(Math.cos(a)*r*1.4,0,Math.sin(a)*r*.7)
      const az=a+(rng()-.5)*.6
      const len=tall*(.78+.26*rng())
      const nodes=compact?6:13
      const path=haste(h,base,az,.04+.16*r/.25+.05*rng(),len,nodes*(compact?1:3),.08,null)
      colmo(b,h,path,.019+.004*rng(),.014,culm,0,compact?1:3)
      const top=path[path.length-1]
      // Palmito: folhas novas em cartucho no topo.
      lamina(b,h,top,az,.35,1.35,.025,young,0,.05,{arch:.02,segments:3})
      const leaves=compact?5:10
      for(let i=0;i<leaves;i++){
        const t=.6+.38*i/leaves,p=F.along(path,t)
        const la=az+i*2.4+(rng()-.5)*.6
        const L=1.2+.5*rng()
        const level=compact||i%2===0?0:1
        b.blade(p,la,L*.7,L*(.05+.25*t)-.35,L*.45,.058,i%3?leaf:young,level,level?5:7,.05+.2*t,true,(rng()-.5)*.6)
      }
      if(compact)continue
      // Palha seca: folhas mortas penduradas no colmo.
      for(let i=0;i<4;i++){
        const p=F.along(path,.22+.4*i/4+.05*rng())
        const la=az+i*2.2+rng()
        b.blade(p,la,.18+.12*rng(),-(.45+.3*rng()),.06,.04,straw,i%2?2:1,4,-.1,true,.4)
      }
    }
  },

  // Arbusto ereto, folhas trifolioladas, vagens peludas em cachos nos nós.
  soja(b,rng,h,variant,compact){
    const stem=h.paint(0x678a3a,0x9a7f4e,.2,0)
    const leaf=h.paint(0x4c7d2e,0xd3b443,.72,1)
    const pod=h.paint(0x88994e,0x9b7748,.3,4)
    const flower=h.paint(0xc8a0de,0xb58fcc,.4,3)
    const Ht=[.82,.74,.9][variant]
    const nodes=compact?5:8
    const main=haste(h,h.vec(),rng()*tau,.04,Ht*.78,nodes,.08,rng)
    b.stalk(main,main.map((_,j)=>.0075*(1-.6*j/nodes)),stem,0,4)
    const leafAt=(p,az,size,level)=>trifolio(b,h,p,az,{petiole:.12*size,leaf:.13*size,width:.1*size,
      mat:leaf,stem,level,lift:.4+.6*rng(),droop:.06+.1*rng(),tilt:-.2+.5*rng(),fold:false})
    for(let i=1;i<=nodes;i++){
      const t=i/nodes,p=F.along(main,t),az=i*2.4+variant
      leafAt(p,az,.8+.35*Math.sin(Math.PI*(.25+.6*t)),i%2?0:1)
      if(!compact&&i<nodes-1){
        for(let k=0;k<2+Math.floor(rng()*3);k++){
          const pa=az+Math.PI+(rng()-.5)*2
          const q=p.clone().add(h.vec(0,-.01*k,0))
          vagem(b,h,q,q.clone().add(h.vec(Math.cos(pa)*.04,-.035-.01*rng(),Math.sin(pa)*.04)),.0075,pod,k>1?2:1,.6)
        }
        if(i>2&&rng()<.5)b.petal(p.clone().add(h.vec(0,.01,0)),h.direction(az+1.7),h.vec(0,1,0),.008,flower,2,.45)
      }
      // Ramos laterais nos nós de baixo.
      if(i<=(compact?2:[4,3,5][variant])&&i>0){
        const ba=az+Math.PI*.8
        const br=haste(h,p,ba,.6+.25*rng(),Ht*(.55+.12*rng())*(1-.08*i),4,-.45,rng)
        b.stalk(br,[.005,.0045,.004,.003,.002],stem,i===1||compact?0:1,3)
        for(let k=1;k<=3;k++){
          const q=F.along(br,k/3)
          leafAt(q,ba+k*2.4,.85,k===2?1:0)
          leafAt(q,ba+k*2.4+2.6,.7,compact?0:2)
          if(!compact&&k<3){
            const pa=ba+rng()*tau
            vagem(b,h,q,q.clone().add(h.vec(Math.cos(pa)*.03,-.035,Math.sin(pa)*.03)),.0062,pod,2,.6)
          }
        }
      }
    }
  },

  // Milho tropical alto: folhas largas em duas fileiras com pontas caídas,
  // espiga com palha, pendão aberto e raízes-escora na base.
  milhoSafrinha(b,rng,h,variant,compact){
    const stalkMat=h.paint(0x5f8f38,0xbfa060,.3,0)
    const leaf=h.paint(0x3b7a2f,0xc9ad68,.85,1)
    const dry=h.paint(0x9b9a4e,0xc2a46c,.6,6)
    const husk=h.paint(0xa9c463,0xd8c080,.6,6)
    const silk=h.paint(0x9a5a30,0x6a3a20,.4,3)
    const tassel=h.paint(0xd6c47a,0xc9a05c,.45,2)
    const Ht=[1.95,1.78,2.1][variant]
    const lean=h.direction(rng()*tau)
    const at=t=>h.vec(lean.x*.05*t*t,Ht*t,lean.z*.05*t*t)
    const n=compact?4:9
    const path=Array.from({length:n+1},(_,j)=>at(j/n))
    b.stalk(path,path.map((_,j)=>.024*(1-.62*j/n)),stalkMat,0,compact?4:6)
    const az0=rng()*tau
    const leaves=compact?8:13
    for(let i=0;i<leaves;i++){
      const t=.07+.86*i/leaves,p=at(t)
      const a=az0+(i%2)*Math.PI+.25*Math.sin(i*1.7)+(rng()-.5)*.3
      const L=(.62+.5*Math.sin(Math.PI*(.15+.8*t)))*(.95+.1*rng())
      const mat=i<2?dry:leaf
      const level=i<2?1:compact||i%3!==2?0:1
      b.blade(p,a,L*.8,-.28+.5*t,L*(.3+.06*Math.sin(t*Math.PI)),.085*(1-.3*t)+.02,mat,level,level?6:8,.1+t*.4,true,(rng()-.5)*1.1)
    }
    // Espiga com palha na axila do meio, inclinada para fora.
    const ears=[[.47,1]]
    if(!compact&&variant===2)ears.push([.36,.8])
    for(const [t,s] of ears){
      const p=at(t),ea=az0+Math.PI*.5+(rng()-.5)*.4,d=h.direction(ea)
      const axis=h.vec(d.x*.5,.86,d.z*.5).normalize()
      const shank=p.clone().addScaledVector(d,.03)
      const pts=[0,.2,.45,.7,.9,1].map(u=>shank.clone().addScaledVector(axis,u*.27*s))
      b.stalk(pts,[.014,.029,.032,.028,.018,.006].map(r=>r*s),husk,0,compact?4:7,.45)
      const tip=pts[pts.length-1]
      if(compact)continue
      for(const k of [-1,1])b.blade(tip,ea+k*.5,.05,.06,.02,.02,husk,2,3,.45,true)
      for(let k=0;k<6;k++){
        const sa=ea+k*1.1,sd=h.direction(sa)
        b.thread(tip,tip.clone().add(h.vec(sd.x*.04,.025-.03*rng(),sd.z*.04)),.004,sa,silk,2,.5)
      }
    }
    // Pendão: eixo central e ramos abertos e caídos.
    const top=at(1),spike=top.clone().add(h.vec(0,.3,0))
    b.stalk([top,top.clone().add(h.vec(0,.15,0)),spike],[.006,.004,.002],tassel,0,3,.5)
    const branches=compact?4:11
    for(let i=0;i<branches;i++){
      const ba=i*2.39996+rng()*.3,bd=h.direction(ba)
      const base=top.clone().add(h.vec(0,.04+.1*i/branches,0))
      const L=.18+.08*rng()
      const mid=base.clone().add(h.vec(bd.x*L*.45,L*.22,bd.z*L*.45))
      const end=base.clone().add(h.vec(bd.x*L*.8,L*.05-.05*rng(),bd.z*L*.8))
      b.thread(base,mid,.016,ba+1.2,tassel,i%3===0?0:1,.5,.8)
      b.thread(mid,end,.014,ba+1.2,tassel,i%3===0?0:1,.5,.4,base)
    }
    if(compact)return
    // Raízes-escora no primeiro nó.
    for(let i=0;i<6;i++){
      const ra=i*tau/6+rng()*.4,rd=h.direction(ra)
      const s=at(.05)
      b.stalk([s,h.vec(rd.x*.05,.03,rd.z*.05),h.vec(rd.x*.09,-.01,rd.z*.09)],[.006,.005,.004],stalkMat,1,3)
    }
  },

  // Moita baixa e larga de ramos trifoliolados, flor branco-lilás e vagens
  // chatas, bege com riscos arroxeados (carioca).
  feijao(b,rng,h,variant,compact){
    const stem=h.paint(0x5d8a34,0x9a8a52,.25,0)
    const leaf=h.paint(0x4c7e2e,0xc6b25e,.72,1)
    const pod=h.paint(0x9bb35c,0xd9c690,.35,4)
    const stripe=h.paint(0x7a4a70,0x7a4636,.3,4)
    const flower=h.paint(0xf1e6f4,0xe6d2ee,.4,3)
    const center=h.vec(0,.08,0)
    b.stalk([h.vec(),center],[.006,.005],stem,0,4)
    const arms=compact?4:[7,6,8][variant]
    // Folhas do centro da moita, mais altas.
    for(let k=0;k<(compact?2:4);k++){
      const s=1+.2*rng()
      trifolio(b,h,center.clone().add(h.vec(0,.12+.04*k,0)),k*1.7+rng(),{petiole:.1*s,leaf:.1*s,width:.085*s,
        mat:leaf,stem,level:0,lift:.9,droop:.1})
    }
    b.stalk([center,center.clone().add(h.vec(0,.24,0))],[.005,.003],stem,0,3)
    for(let i=0;i<arms;i++){
      const az=i*tau/arms+rng()*.5
      const len=.26+.12*rng()
      const br=haste(h,center,az,.75+.4*rng(),len,4,-.35,rng)
      b.stalk(br,br.map((_,j)=>.0045*(1-.5*j/4)),stem,0,3)
      for(let k=1;k<=4;k++){
        const p=F.along(br,k/4),la=az+(k%2?.9:-.9)+(rng()-.5)*.6
        const size=.9+.3*rng()
        trifolio(b,h,p,la,{petiole:.08*size,leaf:.1*size,width:.085*size,mat:leaf,stem,
          level:compact||k%2===0?0:1,lift:.6+.5*rng(),droop:.08+.1*rng()})
        if(compact||k===1)continue
        if(rng()<.8){
          const pa=az+(rng()-.5)*1.4
          vagemChata(b,h,p,pa,.1+.04*rng(),.0085,pod,stripe,1,.62,.6)
          if(rng()<.5)vagemChata(b,h,p,pa+.6,.09+.03*rng(),.008,pod,stripe,2,.62,.5)
        }
        if(rng()<.45){
          const f=p.clone().add(h.vec(0,.02,0))
          b.petal(f,h.direction(la+2),h.vec(0,1,0),.01,flower,2,.45)
          b.petal(f,h.direction(la-1),h.vec(0,1,0),.009,flower,2,.45)
        }
      }
    }
  },

  // Rasteira: ramos deitados em roseta, folhas com quatro folíolos (dois
  // pares), flores amarelas nas axilas e ginóforos (esporões) até o chão.
  amendoim(b,rng,h,variant,compact){
    const stem=h.paint(0x6f8a3c,0x9a8450,.25,0)
    const leaf=h.paint(0x4b8234,0xb0a450,.7,1)
    const flower=h.paint(0xf7c21c,0xf0b020,.4,3)
    const peg=h.paint(0xa89870,0x9a8460,.2,0)
    const quad=(p,az,s,level)=>{
      const d=h.direction(az)
      const tip=h.step(p,d,.045*s,.04*s)
      b.stalk([p,tip],[.0022,.0016],stem,level,3,.05)
      const mid=h.step(tip,d,.022*s,.003)
      b.stalk([tip,mid],[.0015,.001],stem,level,3,.05)
      for(const q of [tip,mid])for(const k of [-1,1]){
        b.blade(q,az+k*1.15,.045*s,.008,.008,.032*s,leaf,level,3,.05,true,.05)
      }
    }
    const branches=compact?4:[6,5,8][variant]
    const erect=compact?1:[2,3,2][variant]
    const all=[]
    for(let i=0;i<branches;i++){
      const az=i*tau/branches+rng()*.4
      all.push({path:haste(h,h.vec(),az,1.2+.2*rng(),.28+.1*rng(),4,-.35,rng),az})
    }
    for(let i=0;i<erect;i++){
      const az=rng()*tau
      all.push({path:haste(h,h.vec(),az,.25+.2*rng(),.2+.04*rng(),4,.1,rng),az})
    }
    for(const [n,{path,az}] of all.entries()){
      b.stalk(path,path.map((_,j)=>.0035*(1-.5*j/4)),stem,0,3)
      for(let k=1;k<=4;k++){
        const p=F.along(path,k/4),la=az+(k%2?1:-1)+(rng()-.5)*.5
        quad(p,la,.9+.25*rng(),compact||k>2?0:1)
        if(compact)continue
        if(rng()<.5){
          const f=p.clone().add(h.vec(0,.012,0))
          // Estandarte em pé, virado para fora, e duas asas.
          const out=h.direction(la+Math.PI)
          b.petal(f,h.vec(out.x*.3,1,out.z*.3).normalize(),out,.024,flower,1,.4)
          b.petal(f,h.direction(la+Math.PI+1.2),h.vec(0,1,0),.016,flower,1,.4)
          b.petal(f,h.direction(la+Math.PI-1.2),h.vec(0,1,0),.016,flower,2,.4)
        }
        if(n<branches&&rng()<.55)b.stalk([p,h.vec(p.x*1.02,-.01,p.z*1.02)],[.0014,.0012],peg,2,3,.55)
      }
    }
  },

  // Touceira de perfilhos com folhas estreitas e panículas pendentes douradas.
  arrozIrrigado(b,rng,h,variant,compact){
    const stem=h.paint(0x7aa044,0xc8aa58,.35,0)
    const leaf=h.paint(0x5a9636,0xc9b056,.85,1)
    const head=h.paint(0xcab650,0xdcae48,.4,2)
    const grain=h.paint(0xd6c060,0xe0b24c,.3,7)
    const tillers=compact?8:[16,13,20][variant]
    const tall=[.74,.68,.8][variant]
    for(let i=0;i<tillers;i++){
      const az=rng()*tau,r=.035*Math.sqrt(rng())
      const base=h.vec(Math.cos(az)*r,0,Math.sin(az)*r)
      const L=tall*(.85+.22*rng())
      const culm=haste(h,base,az,.05+.22*rng(),L,4,.08,rng)
      b.stalk(culm,[.0035,.003,.0026,.0022,.0018],stem,0,3)
      const lv=compact?2:3
      for(let k=0;k<lv;k++){
        const t=.08+.3*k,p=F.along(culm,t)
        const la=az+(k%2?Math.PI*.8:0)+(rng()-.5)*.8
        const len=.42+.12*rng()-k*.05
        b.blade(p,la,len*.42,len*.72,len*.08,.013,leaf,k===0||compact?0:1,5,.05,true,.2)
      }
      // Folha-bandeira mais curta e ereta.
      if(!compact)b.blade(F.along(culm,.82),az+.6,.1,.22,.03,.012,leaf,1,4,.3,true,.1)
      // Panícula: eixo que se curva para baixo com ramos e grãos.
      const top=culm[culm.length-1]
      const axis=F.curve(h,top,az,.2+.2*rng(),.2+.04*rng(),5,1.9+.5*rng(),rng)
      b.stalk(axis,axis.map((_,j)=>.0032*(1-.5*j/5)),head,0,3,.4)
      const rami=compact?3:7
      for(let k=1;k<=rami;k++){
        const t=k/(rami+.5),p=F.along(axis,t),d=F.tangent(axis,t)
        const side=(k%2?1:-1)*(.5+.3*rng())
        const ra=Math.atan2(d.z,d.x)+side
        const end=p.clone().add(h.vec(Math.cos(ra)*.035,-.06-.03*rng(),Math.sin(ra)*.035))
        b.thread(p,end,compact?.009:.006,ra+1.57,head,compact||k%2?0:1,.4,.6)
        if(compact)continue
        for(let g=1;g<=4;g++){
          const q=p.clone().lerp(end,g/4.4)
          const off=h.vec((rng()-.5)*.006,-.004,(rng()-.5)*.006)
          b.stalk([q,q.clone().add(off).add(h.vec(0,-.009,0))],[.0022,.0014],grain,2,3,.45)
        }
      }
    }
  },

  // Arbusto piramidal: ramos frutíferos quase horizontais, folhas palmadas
  // de 3 a 5 lobos e capulhos abertos de algodão branco entre brácteas.
  algodao(b,rng,h,variant,compact){
    const stem=h.paint(0x6a6a3a,0x7a5a3a,.15,0)
    const leaf=h.paint(0x44782d,0x9a4e34,.72,1)
    const cotton=h.paint(0xf7f5ef,0xfbfaf6,.25,4)
    const bract=h.paint(0x6a5a38,0x5e4a30,.25,6)
    const green=h.paint(0x6f9a3e,0x8a8a44,.25,4)
    const petal=h.paint(0xf3e9b5,0xe9b6c8,.4,3)
    const Ht=[1.22,1.05,1.38][variant]
    const main=haste(h,h.vec(),rng()*tau,.03,Ht*.92,7,.06,rng)
    b.stalk(main,main.map((_,j)=>.012*(1-.65*j/7)),stem,0,5)
    const leafAt=(p,az,s,level)=>palmada(b,h,rng,p,az,{petiole:.1*s,lift:.6,lobes:5,length:.14*s,width:.085*s,
      spread:.42,mat:leaf,stem,level,droop:.1,stemRadius:.0025})
    const boll=(p,level,open)=>{
      if(!open){F.berry(b,h,p.clone().add(h.vec(0,-.012,0)),.022,green,level,.6,1.3);return}
      for(let k=0;k<4;k++){
        const a=k*tau/4+rng()*.3,d=h.direction(a)
        F.berry(b,h,p.clone().add(h.vec(d.x*.025,.004,d.z*.025)),.032,cotton,level,.7,.9)
        b.blade(p.clone().add(h.vec(0,-.008,0)),a+.4,.034,-.016,.004,.016,bract,Math.min(2,level+1),2,.7,true)
      }
      F.berry(b,h,p.clone().add(h.vec(0,.028,0)),.028,cotton,level,.7,.9)
    }
    const branches=compact?6:[11,9,12][variant]
    for(let i=0;i<branches;i++){
      const t=.2+.72*i/branches,p=F.along(main,t),az=i*2.39996+variant
      const L=(1-t)*.5+.12
      const br=haste(h,p,az,1.05+.25*rng(),L,3,.15,rng)
      b.stalk(br,[.006,.005,.004,.003],stem,i%2&&!compact?1:0,3)
      for(let k=1;k<=3;k++){
        const q=F.along(br,k/3)
        leafAt(q,az+(k%2?1:-1)*.9,.9+.3*(1-t),compact||k===2?0:1)
        if(compact&&k!==3)continue
        const open=variant===1?rng()<.5:rng()<.8
        if(k>=2)boll(q.clone().add(h.vec(0,.03,0)),0,open)
        else if(!compact&&rng()<.3){
          const f=q.clone().add(h.vec(0,.025,0))
          for(let m=0;m<3;m++)b.petal(f,h.direction(az+m*2.1),h.vec(0,1,0),.022,petal,2,.5)
        }
      }
      if(i%2===0)leafAt(p,az+Math.PI,.9,compact?0:1)
    }
    // Ponteiro com folhas novas.
    const top=main[main.length-1]
    for(let k=0;k<(compact?2:4);k++)leafAt(top,k*tau/4+rng(),.75,0)
  },

  // Hastes lenhosas cinzentas com cicatrizes de folha, ramificação em
  // forquilha e copa só no alto: folhas palmadas de 5 a 7 lobos em pecíolos
  // longos e avermelhados.
  mandioca(b,rng,h,variant,compact){
    const bark=h.paint(0xa69a86,0x9a8c76,.08,0)
    const tender=h.paint(0x7f8a52,0x8a7d5a,.15,0)
    const petiole=h.paint(0xa8423a,0x9a5a40,.25,0)
    const leaf=h.paint(0x3a6a30,0x9a9446,.72,1)
    const stems=compact?1:[2,1,3][variant]
    const fork=[1.2,1.35,1.1][variant]
    const crown=(tip,az,n,level)=>{
      for(let k=0;k<n;k++){
        const la=az+k*2.39996+rng()*.4
        const s=.85+.3*rng()
        palmada(b,h,rng,tip.clone().add(h.vec(0,-.04*k/n,0)),la,{petiole:.22*s,lift:.55+.5*rng(),lobes:k%2?7:5,
          length:.22*s,width:.052*s,spread:.62,mat:leaf,stem:petiole,level:k%2&&!compact?1:level,droop:.25,stemRadius:.003})
      }
    }
    for(let s=0;s<stems;s++){
      const az=rng()*tau,base=h.vec(Math.cos(az)*.04*s,0,Math.sin(az)*.04*s)
      const len=fork*(s?.85+.15*rng():1)
      const path=haste(h,base,az,.06+.12*s,len,compact?4:16,.05,rng)
      colmo(b,h,path,.022,.016,bark,0,2)
      const top=path[path.length-1]
      const forks=compact?2:[3,2,3][variant]
      for(let f=0;f<forks;f++){
        const fa=az+f*tau/forks+rng()*.5
        const br=haste(h,top,fa,.35+.2*rng(),.5+.2*rng(),compact?2:5,-.1,rng)
        b.stalk(br,br.map((_,j)=>.013*(1-.5*j/(br.length-1))),f===0?bark:tender,0,5)
        const tip=br[br.length-1]
        crown(tip,fa,compact?4:9,0)
        if(!compact)crown(F.along(br,.6),fa+1,3,1)
      }
    }
  },

  // Rasteira: ramas que correm pelo chão a partir do pé, folhas grandes de
  // cinco lobos rasos em pecíolos altos (formam um tapete de ~45 cm),
  // gavinhas, flores amarelas em trombeta e abóboras no chão: de pescoço
  // (bege-alaranjada, variantes 0 e 2) ou redonda e gomada (variante 1).
  abobora(b,rng,h,variant,compact){
    const vine=h.paint(0x6a8f3a,0xa89a5a,.25,0)
    const petiole=h.paint(0x5f8a36,0xa09454,.25,0)
    const leaf=h.paint(0x4a7a32,0xb0a058,.6,1)
    const spot=h.paint(0x8fae78,0xc2b47a,.5,1)
    const flower=h.paint(0xf2b21c,0xe8a018,.4,3)
    const skin=[h.paint(0xd6a25a,0xd09a50,.15,4),h.paint(0xc8782c,0xbf6e28,.15,4),h.paint(0xdcb070,0xd4a464,.15,4)][variant]
    const stalkM=h.paint(0x8a8a50,0x9a8a58,.1,4)
    const runners=compact?3:[4,3,5][variant]
    const reach=[1.7,1.5,1.9][variant]
    const nodesAll=[]
    for(let i=0;i<runners;i++){
      const az=i*tau/runners+rng()*.6
      // Rama rente ao chão, serpenteando.
      const pts=[]
      const segs=compact?5:9
      for(let j=0;j<=segs;j++){
        const t=j/segs,a=az+Math.sin(t*5+i)*.25
        pts.push(h.vec(Math.cos(a)*reach*t*(.85+.15*(i%2)),.02+.015*Math.sin(t*9),Math.sin(a)*reach*t*(.85+.15*(i%2))))
      }
      b.stalk(pts,pts.map((_,j)=>.011*(1-.45*j/segs)),vine,0,4,-.2,pts[0])
      for(let j=1;j<=segs;j+=compact?2:1)nodesAll.push({p:pts[j],az,t:j/segs,i})
    }
    for(const [k,{p,az,t}] of nodesAll.entries()){
      const la=az+(k%2?1.1:-1.1)+(rng()-.5)*.5
      const lvl=compact||k%2===0?0:1
      // Pecíolo alto e arqueado; lâmina quase horizontal de cinco lobos.
      const ph=(.28+.14*rng())*(1-.35*t)+.06
      const pet=F.curve(h,p,la,.25,ph,3,.55,rng)
      b.stalk(pet,[.006,.005,.0045,.004],petiole,lvl,3,-.05)
      const tip=pet[pet.length-1]
      const L=(.15+.05*rng())*(1-.25*t)
      for(let l=0;l<5;l++){
        const u=l/4-.5
        lamina(b,h,tip,la+u*2.2,L*(1-Math.abs(u)*.35),-.1+.12*Math.abs(u),L*.85,l===2&&!compact&&k%3===0?spot:leaf,lvl,-.05,
          {arch:.1,droop:.05,segments:compact?2:3})
      }
      if(!compact&&k%3===1){
        // Gavinha enrolada.
        const g0=p.clone().add(h.vec(0,.02,0)),d=h.direction(la+1.6)
        const g=[g0]
        for(let s=1;s<=4;s++)g.push(g0.clone().add(h.vec(d.x*.025*s+Math.cos(s*1.8)*.012,.012*s,d.z*.025*s+Math.sin(s*1.8)*.012)))
        b.stalk(g,g.map(()=>.0015),petiole,2,3,.1)
      }
      if(k%4===2){
        // Flor em trombeta: cinco pétalas abrindo para cima.
        const f=p.clone().add(h.vec(0,.08+.04*rng(),0)),fa=rng()*tau
        b.stalk([p,f],[.004,.003],petiole,1,3,.4)
        const n=h.vec(0,1,0)
        for(let q=0;q<5;q++){
          const d=h.direction(fa+q*tau/5).add(h.vec(0,1.3,0)).normalize()
          b.petal(f.clone().addScaledVector(d,.02),d,n,.035,flower,compact?0:1,.45,f,true)
        }
      }
    }
    // Abóboras deitadas no chão.
    const nf=compact?1:[2,3,2][variant]
    for(let i=0;i<nf;i++){
      const a=i*2.3+rng(),r0=reach*(.35+.3*rng()),fa=rng()*tau
      const c=h.vec(Math.cos(a)*r0,0,Math.sin(a)*r0),d=h.direction(fa)
      const round=variant===1
      const len=round?.24:.34+.06*rng()
      const R=round?.15:.11
      const path=[]
      for(let j=0;j<=6;j++){
        const t=j/6
        path.push(c.clone().add(h.vec(d.x*(t-.5)*len,R*(round?.85:1)*(1-(round?0:.25*t)),d.z*(t-.5)*len)))
      }
      F.tube(b,h,path,(t,ang)=>{
        const base=round?Math.pow(Math.sin(Math.PI*(.04+.92*t)),.55):
          // De pescoço: bulbo largo atrás, pescoço mais fino na frente.
          (t<.5?Math.pow(Math.sin(Math.PI*(.03+.94*t)),.5):.62+.1*Math.cos(Math.PI*(t-.5)*1.6))*Math.pow(Math.sin(Math.PI*(.02+.96*t)),.25)
        return R*base*(1+(round?.07:.03)*Math.cos(ang*10))
      },compact?7:12,skin,0,.65,{joint:c,shade:(t,ang)=>.86+.14*Math.cos(ang*10)})
      const e=path[path.length-1]
      b.stalk([e,e.clone().add(h.vec(d.x*.04,.03,d.z*.04))],[.012,.009],stalkM,1,4,.65)
    }
  }
}

export const communities={
  canavial:community(3.2,.5,.05,.62,.02,['canaDeAcucar']),
  sojal:community(.85,.45,.05,.58,.02,['soja']),
  milharalSafrinha:community(2.1,.4,.06,.55,.03,['milhoSafrinha']),
  // Roça familiar: o trio milho-feijão-abóbora (milho C4 em cima, feijão no
  // meio, abóbora cobrindo o chão; Gliessman, Cap. 4) e a mandioca que fica
  // na seca.
  rocaFamiliar:community(1.6,.5,.16,.5,.08,['milhoSafrinha','feijao','abobora','mandioca']),
  arrozal:community(.85,.85,.04,.56,.01,['arrozIrrigado']),
  algodoal:community(1.2,.4,.05,.62,.02,['algodao']),
  amendoinzal:community(.3,.45,.06,.5,.03,['amendoim'])
}
