import {profile,tree,community,species} from './perfil.js'
import * as F from './formas.js'

// Cerrado: árvores tortuosas de casca grossa (ipê, pequi, barbatimão),
// arbusto da lobeira, campo rupestre (canela-de-ema, sempre-viva), capim
// nativo e a vereda com buriti.
//
// Contrato do módulo de bioma (ver src/brasil/LEIA-ME.md):
// profiles: id -> perfil (perfil.js); taxa: id -> nome científico;
// shapes: id -> (b,rng,h,variant,compact)=>void (construtor realista);
// communities: id -> community(...) para createBiome.

const tau=Math.PI*2

export const profiles={
  // Caducifólio da seca: evergreen:false faz o motor tirar as folhas em 'winter'.
  ipeAmarelo:tree('cerrado','Ipê-amarelo-do-cerrado','cerrado',8,6.5,0x5f8a3c,0x9a8a3e,{blooms:true,evergreen:false,dryBloom:true}),
  // Semidecíduas: trocam parte das folhas no fim da seca. dryLeaves é a
  // fração da folhagem que fica na seca máxima.
  pequizeiro:tree('cerrado','Pequizeiro','cerrado',8,7.5,0x4b7533,0x7d8040,{dryLeaves:.5}),
  barbatimao:tree('cerrado','Barbatimão','cerrado',4,4.2,0x66853c,0x8f8a48,{dryLeaves:.45}),
  lobeira:profile('cerrado','Lobeira','cerrado',3,4,1.3,.08,7,16,0x8a9c78,0x9a9a70,false,{woody:true,evergreen:true}),
  canelaDeEma:profile('cerrado','Canela-de-ema','campoRupestre',1.2,1.1,.45,.06,4,10,0x7b9273,0x9c9a72,true,{woody:true,evergreen:true}),
  buriti:tree('cerrado','Buriti','vereda',18,9,0x5d8a45,0x8a8a50),
  capimBarbaDeBode:profile('cerrado','Capim-barba-de-bode','cerrado',.62,.42,.18,.42,3,9,0x8d9a62,0xcdb67c,false,{evergreen:true}),
  // Capim de solo encharcado (vereda, campo úmido); indica laje que represa água.
  capimRaboDeBurro:profile('cerrado','Capim-rabo-de-burro','vereda',1.4,.8,.3,.3,5,12,0x6f8f55,0xcbb98a,false,{evergreen:true}),
  sempreViva:profile('cerrado','Sempre-viva-pé-de-ouro','campoRupestre',.38,.26,.1,.35,2.5,7,0x6e8c58,0xc9a24a,true,{evergreen:true})
}

export const taxa={
  ipeAmarelo:species('Handroanthus ochraceus'),
  pequizeiro:species('Caryocar brasiliense'),
  barbatimao:species('Stryphnodendron adstringens'),
  lobeira:species('Solanum lycocarpum'),
  canelaDeEma:species('Vellozia squamata'),
  buriti:species('Mauritia flexuosa'),
  capimBarbaDeBode:species('Aristida riparia'),
  capimRaboDeBurro:species('Andropogon bicornis'),
  sempreViva:species('Comanthera elegans')
}

// ---------------------------------------------------------------------------
// Funções locais

// Caminho tortuoso: cada segmento muda de rumo de forma brusca, como os
// galhos do cerrado que rebrotam depois do fogo. `rise` puxa para cima.
function torto(h,rng,base,az,tilt,length,segments=4,kink=.45,rise=0){
  // Ziguezague em torno do rumo geral: cada segmento desvia para o lado
  // oposto ao anterior, sem perder a direção do galho.
  const pts=[base.clone()],side=rng()<.5?-1:1
  for(let i=1;i<=segments;i++){
    const zig=(i%2?1:-1)*side
    const a=az+zig*kink*(.5+.6*rng())
    const t=Math.max(.04,Math.min(1.45,tilt+zig*kink*.4*rng()+(rng()-.5)*kink*.4-rise*i))
    const d=h.direction(a),l=length/segments*(.8+.4*rng()),p=pts[i-1]
    pts.push(h.vec(p.x+d.x*Math.sin(t)*l,p.y+Math.cos(t)*l,p.z+d.z*Math.sin(t)*l))
  }
  return pts
}

function galho(b,h,rng,base,az,tilt,length,radius,mat,level=0,{segments=4,kink=.4,rise=0,taper=.35,sides}={}){
  const pts=torto(h,rng,base,az,tilt,length,segments,kink,rise)
  b.stalk(pts,pts.map((_,j)=>radius*(1-(1-taper)*j/(pts.length-1))),mat,level,sides??(level?4:6),-.2,pts[0])
  return pts
}

// Árvore tortuosa: tronco inclinado de casca sulcada, galhos primários
// que saem em alturas diferentes e secundários curtos. Devolve as pontas
// ({p, az, level}) para as folhas, flores e frutos de cada espécie.
function arvoreTorta(b,h,rng,{height,trunk,radius,spread,mains=4,second=2,bark,kink=.6,lean=.25,
  furrows=.14,compact=false,start=.7,crown=spread*.35,open=.45}){
  const az0=rng()*tau
  const tp=torto(h,rng,h.vec(),az0,lean,trunk,4,.3)
  F.tube(b,h,tp,(t,a)=>radius*(1-.3*t)*(1+furrows*Math.max(0,Math.cos(a*7+t*11+az0))+.06*Math.cos(a*3+t*5)),
    9,bark,0,-.2,{cap:false})
  const tips=[]
  // Altura que os galhos precisam vencer; a folhagem ocupa o resto.
  const rise=Math.max(.4,height-trunk-crown*.6)
  for(let i=0;i<mains;i++){
    const az=az0+i*tau/mains+(rng()-.5)*.8
    const tilt=open+rng()*.45
    const len=Math.hypot(spread*.55,rise)*(.85+.25*rng())
    const s=F.along(tp,start+(1-start)*rng())
    const p=galho(b,h,rng,s,az,tilt,len,radius*.42,bark,0,{kink,rise:.06,segments:4})
    const nSub=compact?1:second
    for(let k=0;k<nSub;k++){
      const q=F.along(p,.35+.5*(k+rng()*.4)/Math.max(1,nSub))
      const az2=az+(k%2?1:-1)*(.7+.6*rng())
      const sub=galho(b,h,rng,q,az2,Math.min(1.25,tilt+.3),len*(.42+.18*rng()),radius*.17,bark,compact?0:1,
        {kink,rise:.03,segments:3})
      tips.push({p:sub[sub.length-1],az:az2,level:1})
    }
    tips.push({p:p[p.length-1],az,level:0})
  }
  return {trunk:tp,tips}
}

// Folhagem em ramalhetes: em cada ponta, grupos de folhas espalhados numa
// cúpula de raio `radius`, presos por raminhos finos. `leaves(p,az,level)`
// desenha um grupo. Nível 0 forma a silhueta; 1 e 2 adensam de perto.
function copa(b,h,rng,tips,{radius,clusters=9,twig=null,compact=false,leaves}){
  const out=[]
  for(const tip of tips){
    const n=compact?Math.max(2,Math.ceil(clusters/3)):clusters
    for(let k=0;k<n;k++){
      const a=rng()*tau,up=.1+.9*Math.sqrt(rng()),s=Math.sqrt(1-up*up)
      const r=radius*(.4+.6*rng())
      const p=tip.p.clone().add(h.vec(Math.cos(a)*s*r,up*r*.75-radius*.12,Math.sin(a)*s*r))
      // Metade no nível 0: de longe só ele aparece e precisa encher a copa.
      const lvl=compact?0:[0,0,1,2][k%4]
      if(twig&&!compact)b.stalk([tip.p,tip.p.clone().lerp(p,.5).add(h.vec(0,.04,0)),p],[.012,.008,.004],twig,Math.max(1,lvl),3,-.2,tip.p)
      leaves(p,a,lvl)
      out.push({p,a,lvl})
    }
  }
  return out
}

// Ponto aleatório numa bola achatada em torno de `c`.
function ao(h,rng,c,r,squash=.6){
  const a=rng()*tau,u=rng()*2-1,s=Math.sqrt(1-u*u)*r*Math.cbrt(rng())
  return h.vec(c.x+Math.cos(a)*s,c.y+u*r*squash,c.z+Math.sin(a)*s)
}

// Folha composta digitada (ipê): pecíolo e folíolos em leque.
function digitada(b,h,rng,p,az,{size,n=5,mat,level,birth=.05,stalkMat=null}){
  const d=h.direction(az),q=h.step(p,d,size*.35,size*.12)
  if(stalkMat)b.stalk([p,q],[size*.018,size*.012],stalkMat,Math.min(2,level+1),3,birth)
  for(let i=0;i<n;i++){
    const s=(i/(n-1)-.5)*2.4
    b.blade(q,az+s+(rng()-.5)*.2,size*(1-.22*Math.abs(s)),size*(.05-.1*rng()),-size*.04,size*.36,mat,level,3,birth,true,.12)
  }
}

// Folha bipinada (barbatimão): ráquis com pinas recortadas.
function bipinada(b,h,rng,p,az,{size,pairs=4,mat,level,birth=.05}){
  const end=h.step(p,h.direction(az),size*.9,size*(.15+.45*rng()))
  const path=[p,p.clone().lerp(end,.5).add(h.vec(0,size*.06,0)),end]
  for(let i=1;i<=pairs;i++){
    const t=.2+.8*i/pairs,q=F.along(path,t)
    for(const side of [-1,1])b.blade(q,az+side*(1.2+.2*rng()),size*.42*(1-.3*t),size*.02,-size*.03,size*.16,mat,
      i===pairs?level:Math.min(2,level+(i%2)),3,birth,false,.05,true)
  }
  b.blade(end,az,size*.35,0,-size*.03,size*.14,mat,level,3,birth,false,.05,true)
}

// Flor em funil vista de longe: três pétalas largas viradas para fora.
function funil(b,h,rng,c,r,mat,level,birth=.5,petals=3){
  for(let k=0;k<petals;k++){
    const d=h.vec(rng()-.5,rng()-.1,rng()-.5).normalize()
    const n=h.vec().crossVectors(d,h.vec(0,1,0))
    if(n.lengthSq()<1e-4)n.set(1,0,0)
    n.normalize()
    b.petal(c,d,n,r,mat,level,birth)
  }
}

// Flor estrelada de cinco pétalas (lobeira, canela-de-ema com seis).
function estrela(b,h,c,up,r,mat,level,birth,n=5,center=null){
  const u=up.clone().normalize()
  const x=Math.abs(u.y)<.95?h.vec(0,1,0).cross(u).normalize():h.vec(1,0,0)
  const y=h.vec().crossVectors(u,x).normalize()
  for(let i=0;i<n;i++){
    const a=i*tau/n
    const d=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a)).addScaledVector(u,.15).normalize()
    b.petal(c,d,u,r,mat,level,birth)
  }
  if(center)F.berry(b,h,c.clone().addScaledVector(u,r*.25),r*.22,center,level,birth,1.6)
}

// ---------------------------------------------------------------------------

export const shapes={
  // Ipê-amarelo: tronco tortuoso de casca grossa, copa aberta e irregular,
  // folhas digitadas de 5 folíolos e cachos densos de flores amarelas na
  // ponta dos ramos. Com dryBloom no perfil, o motor mostra as flores só na
  // seca ('winter'), quando a folha cai; nas outras estações fica só a copa.
  ipeAmarelo(b,rng,h,variant,compact){
    const bark=h.paint(0x5d5144,0x5d5144,.02,0)
    const leaf=h.paint(0x5f8a3c,0x8f8a3a,.22,1)
    const petiole=h.paint(0x6f7d45,0x7d7a45,.1,0)
    const flower=h.paint(0xf5c518,0xf0b415,.35,3)
    const height=[8,6.6,9.2][variant]
    const spread=height*[.34,.44,.3][variant]
    const {tips}=arvoreTorta(b,h,rng,{height,trunk:height*[.4,.34,.46][variant],radius:[.2,.17,.23][variant],
      spread,mains:[4,5,3][variant],second:3,bark,kink:.55,lean:.2+.1*variant,compact})
    // Copa de folhas digitadas, que cai inteira na seca.
    copa(b,h,rng,tips,{radius:spread*.34,clusters:compact?6:9,twig:bark,compact,leaves(p,a,lvl){
      for(let k=0;k<3;k++)digitada(b,h,rng,p,a+(k-1)*2.1,{size:lvl?.3:.38,mat:leaf,level:lvl,stalkMat:compact?null:petiole})
    }})
    // Cachos de flores amarelas no alto de cada ramo: bolas densas de
    // funis, que de longe pintam a copa toda de amarelo.
    copa(b,h,rng,tips,{radius:spread*.32,clusters:7,twig:compact?null:bark,compact,leaves(p,a,lvl){
      const n=lvl===0?6:5
      for(let f=0;f<n;f++)funil(b,h,rng,ao(h,rng,p,.2,.7),lvl===0?.1:.075,flower,lvl,.45+.06*rng(),3)
    }})
    if(!compact){
      // Vagens secas (síliquas) penduradas, só de perto.
      const pod=h.paint(0x7c6a46,0x6a5a3c,.05,4)
      for(const [i,tip] of tips.entries())if(i%3===0){
        const s=tip.p,e=s.clone().add(h.vec((rng()-.5)*.1,-.3,(rng()-.5)*.1))
        b.stalk([s,e],[.008,.004],pod,2,3,.75)
      }
    }
  },

  // Pequizeiro: tronco curto e grosso, galhos muito tortos que abrem uma
  // copa larga e baixa, folhas trifolioladas grandes e frutos verdes redondos.
  pequizeiro(b,rng,h,variant,compact){
    const bark=h.paint(0x4f463c,0x4f463c,.02,0)
    const leaf=h.paint(0x4b7533,0x6f7a3a,.18,1)
    const fruit=h.paint(0x6b8a35,0x7d8f38,.08,4)
    const flower=h.paint(0xf3edc8,0xf0e6b0,.3,3)
    const height=[8,7,9][variant]
    const spread=height*[.55,.62,.48][variant]
    const {tips}=arvoreTorta(b,h,rng,{height,trunk:height*[.3,.26,.34][variant],radius:[.24,.21,.27][variant],
      spread,mains:[5,4,6][variant],second:3,bark,kink:.65,lean:.25,furrows:.18,compact,start:.6,open:.7})
    // Folhas trifolioladas grandes, em ramalhetes densos.
    const groups=copa(b,h,rng,tips,{radius:spread*.32,clusters:13,twig:bark,compact,leaves(p,a,lvl){
      for(let k=0;k<3;k++){
        const s=lvl?.2:.3,az=a+(k-1)*2.1+(rng()-.5)*.5
        const q=h.step(p,h.direction(az),s*.45,s*.1)
        const tiltUp=s*(.5-1.1*rng())
        for(const da of [-.85,0,.85])b.blade(q,az+da,s*(da?.85:1),tiltUp,-s*.05,s*.6,leaf,lvl,2,.05,true,.1)
      }
    }})
    // Frutos verdes redondos pendurados sob os ramalhetes.
    for(const [i,g] of groups.entries()){
      if((i+variant)%3)continue
      F.berry(b,h,g.p.clone().add(h.vec(0,-.14,0)),.07,fruit,g.lvl===0?0:1,.62,.92)
    }
    if(!compact)for(const [i,g] of groups.entries())if(i%5===2)funil(b,h,rng,g.p.clone().add(h.vec(0,.06,0)),.05,flower,2,.48,3)
  },

  // Barbatimão: arvoreta de tronco curto e casca muito rugosa, poucos
  // galhos tortos e folhas bipinadas reunidas no fim dos ramos.
  barbatimao(b,rng,h,variant,compact){
    const bark=h.paint(0x5a4636,0x5a4636,.02,0)
    const leaf=h.paint(0x66853c,0x8b8a45,.18,1)
    const pod=h.paint(0x6e5236,0x5e432c,.05,4)
    const spike=h.paint(0xeee4b8,0xe6d8a4,.3,3)
    const height=[4,3.2,4.8][variant]
    const spread=height*[.42,.52,.36][variant]
    const {tips}=arvoreTorta(b,h,rng,{height,trunk:height*[.36,.3,.4][variant],radius:[.17,.14,.19][variant],
      spread,mains:[3,4,3][variant],second:2,bark,kink:.8,lean:.3,furrows:.32,compact,start:.65,crown:spread*.25})
    // Rosetas de folhas bipinadas no fim dos ramos (copa rala, como no campo).
    copa(b,h,rng,tips,{radius:spread*.22,clusters:6,twig:bark,compact,leaves(p,a,lvl){
      const n=lvl===0?6:5
      for(let k=0;k<n;k++)bipinada(b,h,rng,p,k*tau/n+rng()*.5,{size:lvl?.28:.34,mat:leaf,level:lvl})
    }})
    for(const [i,tip] of tips.entries()){
      if(!compact&&i%2===0){
        const p=tip.p.clone().add(h.vec(.04,-.05,0))
        const e=p.clone().add(h.vec((rng()-.5)*.1,-.12,(rng()-.5)*.1))
        b.stalk([p,p.clone().lerp(e,.5).add(h.vec(.02,0,0)),e],[.012,.014,.008],pod,2,4,.7)
      }
      if(!compact&&i%2===1){
        const p=tip.p.clone().add(h.vec(0,.03,0))
        b.stalk([p,p.clone().add(h.vec(.03,.1,0))],[.008,.006],spike,2,4,.5)
      }
    }
  },

  // Lobeira: arbusto ramificado desde a base, acinzentado e espinhento,
  // folhas grandes lobadas, flores roxas com cone amarelo e frutos verdes
  // grandes como laranjas.
  lobeira(b,rng,h,variant,compact){
    const bark=h.paint(0x7f8070,0x7f8070,.03,0)
    const leaf=h.paint(0x8a9c78,0x9aa07a,.2,1)
    const purple=h.paint(0x7a4fb0,0x6e44a0,.3,3)
    const anther=h.paint(0xf0cc2a,0xe8c020,.2,3)
    const fruit=h.paint(0x6f9a46,0x8aa24c,.06,4)
    const thorn=h.paint(0xd9cda0,0xcfc090,.1,5)
    const height=[3,2.4,3.5][variant]
    const stems=[3,4,2][variant]
    const tips=[]
    for(let s=0;s<stems;s++){
      const az=s*tau/stems+rng()*.7
      const p=galho(b,h,rng,h.vec((rng()-.5)*.15,0,(rng()-.5)*.15),az,.18+.25*rng(),height*.75,.05,bark,0,{kink:.35,rise:.02,segments:4})
      tips.push({p:p[p.length-1],az,level:0,path:p})
      for(let k=0;k<(compact?1:3);k++){
        const q=F.along(p,.35+.2*k),az2=az+(k%2?1.3:-1.3)
        const sub=galho(b,h,rng,q,az2,.9+.2*rng(),height*.38,.022,bark,k?1:0,{kink:.3,rise:.1,segments:3})
        tips.push({p:sub[sub.length-1],az:az2,level:k?1:0,path:sub})
        if(!compact)for(let j=1;j<3;j++){
          const a=F.along(sub,j/3),d=F.tangent(sub,j/3)
          b.thread(a,a.clone().add(h.vec(-d.z*.04,.02,d.x*.04)),.006,az2,thorn,2,-.2)
        }
      }
    }
    for(const [i,tip] of tips.entries()){
      const leaves=compact?5:14
      for(let k=0;k<leaves;k++){
        const t=.25+.75*k/leaves,p=F.along(tip.path,t)
        const lvl=compact||k%3!==2?0:k%2?1:2
        const s=(lvl?.28:.34)*(.85+.3*rng())
        b.blade(p,tip.az+k*2.4+(rng()-.5)*.6,s,s*(.3-.5*rng()),-s*.06,s*.55,leaf,lvl,4,.05,true,.1,k%3===0)
      }
      if(i%2===0){
        const c=tip.p.clone().add(h.vec(0,.05,0))
        estrela(b,h,c,h.vec(Math.cos(tip.az)*.5,1,Math.sin(tip.az)*.5),.05,purple,tip.level?1:0,.48,5,compact?null:anther)
      }
      if((i+variant)%2===1||i%3===0){
        const p=F.along(tip.path,.55).add(h.vec(Math.cos(tip.az+1.6)*.12,-.1,Math.sin(tip.az+1.6)*.12))
        F.berry(b,h,p,.075,fruit,0,.62,.95)
      }
    }
  },

  // Canela-de-ema: hastes grossas e fibrosas que se dividem em dois, com
  // um tufo de folhas finas em cada ponta e flores lilás.
  canelaDeEma(b,rng,h,variant,compact){
    const stem=h.paint(0x463f3a,0x463f3a,.02,0)
    const leaf=h.paint(0x7b9273,0x9c9a72,.2,1)
    const flower=h.paint(0xb48ad6,0xa47cc8,.35,3)
    const height=[1.2,.9,1.5][variant]
    const depth=[2,2,3][variant]
    const base=height*.35
    function ramo(p,az,tilt,len,r,d){
      const path=F.curve(h,p,az,tilt,len,3,-.1,rng)
      b.stalk(path,[r,r*.95,r*.9,r*.85],stem,0,5,-.2,path[0])
      const end=path[path.length-1]
      if(d>0){
        for(const s of [-1,1])ramo(end,az+s*(.9+.5*rng()),Math.min(.85,tilt+.2+.1*rng()),len*(.72+.1*rng()),r*.82,d-1)
        return
      }
      // Tufo de folhas finas, arqueadas para fora e para baixo.
      const n=compact?8:16
      for(let k=0;k<n;k++){
        const a=k*tau/n+rng()*.4,l=.17+.09*rng()
        const lvl=k%2===0?0:k%4===1?1:2
        b.blade(end,a,l*(.6+.3*rng()),l*(.55-.7*rng()),l*.1,.016,leaf,lvl,3,-.1,true,.1)
      }
      if(!compact||rng()<.4){
        const f=end.clone().add(h.vec(0,.12,0))
        b.stalk([end,f],[.003,.002],stem,1,3,.45)
        estrela(b,h,f,h.vec(0,1,0),.035,flower,1,.5,6)
      }
    }
    const az=rng()*tau
    const trunk=F.curve(h,h.vec(),az,.08+.05*variant,base,3,.05,rng)
    b.stalk(trunk,[.07,.065,.06,.055],stem,0,6,-.2,trunk[0])
    const top=trunk[trunk.length-1]
    const len=(height-base)/(depth+1)*1.35
    for(const s of [-1,1])ramo(top,az+s*(1+.4*rng()),.4+.15*rng(),len,.045,depth-1)
  },

  // Buriti: estipe liso e alto, coroa esférica de folhas costapalmadas
  // enormes, segmentos pendentes, folhas velhas secas e cachos de frutos
  // marrom-avermelhados.
  buriti(b,rng,h,variant,compact){
    const bark=h.paint(0x8c857a,0x8c857a,.02,0)
    const leaf=h.paint(0x5d8a45,0x7f8a4e,.2,1)
    const dead=h.paint(0x8b6a43,0x7b5c3a,.08,6)
    const petiole=h.paint(0x6f8a48,0x7d8048,.08,0)
    const fruitMat=h.paint(0x7a3b22,0x6d3320,.05,4)
    const stalkMat=h.paint(0x7a5a3a,0x6e5034,.05,0)
    const height=[18,15.5,20][variant]
    const trunkH=height*.72,k=height/18
    const path=F.trunk(b,h,rng,{height:trunkH,radius:.27,top:.23,mat:bark,sides:9,segments:7,wobble:.006,lean:.02+.015*variant})
    const top=path[path.length-1]
    const n=compact?11:[17,14,19][variant]
    for(let i=0;i<n;i++){
      const az=i*2.39996+rng()*.3
      const tilt=.12+1.55*(i/n)+rng()*.12
      const pet=F.curve(h,top,az,tilt,3.2*k*(.85+.3*rng()),3,.25,rng)
      b.stalk(pet,pet.map((_,j)=>.07-.035*j/3),petiole,0,4,-.2,pet[0])
      const tip=pet[pet.length-1],d=F.tangent(pet,1)
      const a0=Math.atan2(d.z,d.x)
      const R=1.9*k*(.9+.2*rng())
      const segs=compact?13:24
      for(let k=0;k<segs;k++){
        const s=(k/(segs-1)-.5)*4.4
        const lvl=k%2?Math.min(2,(i<n*.6?0:1)+1):(i<n*.6?0:1)
        const span=R*(.75+.25*Math.cos(s*.55))*(.9+.2*rng())
        b.blade(tip,a0+s,span,-span*(.35+.25*Math.abs(s)/2.2),span*.3,R*.11,leaf,lvl,4,-.2,true,.15)
      }
    }
    // Saia de folhas secas penduradas sob a coroa.
    const deadN=[3,1,4][variant]
    for(let i=0;i<deadN;i++){
      const az=rng()*tau,d=h.direction(az)
      const p=top.clone().add(h.vec(d.x*.2,-.1,d.z*.2))
      const e=p.clone().add(h.vec(d.x*.5,-1.6,d.z*.5))
      b.stalk([p,e],[.05,.03],dead,0,4,-.2)
      for(let k=0;k<(compact?5:9);k++){
        const a=az+(k/8-.5)*1.6
        b.blade(e,a,.9+.3*rng(),-1.2,.1,.16,dead,k%2?1:0,3,-.2,true,.1)
      }
    }
    // Cachos de frutos: ráquis arqueadas que pendem entre as folhas.
    const bunches=compact?2:[4,3,5][variant]
    for(let c=0;c<bunches;c++){
      const az=c*tau/bunches+rng()*.6
      const ray=F.curve(h,top.clone().add(h.vec(0,.15,0)),az,1.1,2,4,1.4,rng)
      b.stalk(ray,ray.map((_,j)=>.04-.025*j/4),stalkMat,0,4,.55,ray[0])
      const fruits=compact?10:30
      for(let f=0;f<fruits;f++){
        const t=.3+.7*rng(),p=F.along(ray,t)
        F.berry(b,h,ao(h,rng,p,.22,.9),.045,fruitMat,f%3===0?0:1,.62)
      }
    }
  },

  // Capim-barba-de-bode: touceira densa de folhas finas e enroladas, com
  // panículas de aristas trífidas que dão o aspecto de barba.
  capimBarbaDeBode(b,rng,h,variant,compact){
    const blade=h.paint(0x8d9a62,0xcdb67c,.3,9)
    const culm=h.paint(0xa7a06a,0xcfb880,.2,6)
    const awn=h.paint(0xd8c690,0xe0cc94,.35,5)
    const height=[.6,.5,.72][variant]
    F.tussock(b,h,rng,{count:compact?24:[48,40,56][variant],height:height*.78,width:.005,spread:.42+.08*variant,mat:blade,level:0})
    const culms=compact?4:[9,7,12][variant]
    for(let i=0;i<culms;i++){
      const az=rng()*tau,lean=.12+.25*rng()
      const path=F.curve(h,h.vec(),az,lean,height*(.85+.25*rng()),3,.25,rng)
      b.stalk(path,[.0025,.002,.0018,.0015],culm,i%2?1:0,3,.25,path[0])
      const top=path[path.length-1],d=F.tangent(path,1)
      // Espiguetas ao longo da panícula, cada uma com três aristas abertas.
      const spikes=compact?3:6
      for(let k=0;k<spikes;k++){
        const t=.6+.4*k/spikes,p=F.along(path,t)
        const a=az+(k%2?.7:-.7)
        for(const s of [-.5,0,.5]){
          const e=p.clone().add(h.vec(Math.cos(a+s)*.06,-.03+.03*s+d.y*.02,Math.sin(a+s)*.06))
          b.thread(p,e,.003,a+s,awn,k===spikes-1?1:2,.4)
        }
      }
      b.thread(top,top.clone().add(h.vec(d.x*.07,.05,d.z*.07)),.003,az,awn,1,.4)
    }
  },

  // Capim-rabo-de-burro: touceira alta de folhas largas e arqueadas; os
  // colmos se ramificam no terço de cima em muitos raminhos curtos com
  // espatas e racemos de pelos brancos, que juntos formam a "vassoura"
  // densa e clara, de 30 a 40 cm, no alto de cada colmo.
  capimRaboDeBurro(b,rng,h,variant,compact){
    const blade=h.paint(0x6f8f55,0xc4b07a,.3,1)
    const culm=h.paint(0x9a9a62,0xc9b684,.2,0)
    const spathe=h.paint(0xb09a64,0xc8ad78,.3,6)
    const hair=h.paint(0xeee8d8,0xe0d4b4,.6,2)
    const height=[1.4,1.2,1.6][variant]
    F.tussock(b,h,rng,{count:compact?22:[44,36,52][variant],height:height*.5,width:.011,spread:.55,mat:blade,level:0})
    const culms=compact?4:[8,6,10][variant]
    for(let i=0;i<culms;i++){
      const az=i*2.39996+rng()*.6,lean=.05+.16*rng()
      const len=height*(.85+.18*rng())
      const path=F.curve(h,h.vec(),az,lean,len,4,.08,rng)
      b.stalk(path,path.map((_,j)=>.004*(1-.4*j/(path.length-1))),culm,i<3?0:1,3,.2,path[0])
      // Vassoura: raminhos curtos apertados contra o eixo, cada um com uma
      // espata cor de palha e um tufo de pelos brancos.
      const n=compact?7:16
      for(let k=0;k<n;k++){
        const t=.7+.3*k/n,p=F.along(path,t)
        const a=k*2.39996+rng()*.4,d=h.direction(a)
        const r=.035*(1.1-.6*(k/n))
        const end=p.clone().add(h.vec(d.x*r,.08+.04*rng(),d.z*r))
        const lvl=k%3===0?0:k%3===1?1:2
        b.thread(p,end,.024,a,hair,lvl,.4)
        if(!compact&&k%2)b.blade(p,a,.05,.06,.01,.008,spathe,2,2,.38)
      }
      const top=path[path.length-1]
      b.thread(F.along(path,.92),top.clone().add(h.vec(0,.06,0)),.026,az,hair,0,.4)
    }
  },

  // Sempre-viva-pé-de-ouro: roseta rente ao chão e dezenas de escapos
  // dourados de 30 a 40 cm com capítulos brancos na ponta.
  sempreViva(b,rng,h,variant,compact){
    const leaf=h.paint(0x6e8c58,0x8a8f5a,.2,1)
    const scape=h.paint(0xd2aa48,0xc9a040,.15,0)
    const head=h.paint(0xf4efdc,0xefe6c4,.25,3)
    F.rosette(b,h,rng,{count:compact?10:18,length:.06,width:.01,rise:.015,arch:.01,mat:leaf,level:0,rings:2})
    const n=compact?14:[42,30,55][variant]
    const height=[.36,.31,.4][variant]
    for(let i=0;i<n;i++){
      // Escapos abertos em chafariz, mais deitados na borda.
      const az=rng()*tau,lean=.08+.5*Math.sqrt(rng())
      const l=height*(.78+.22*rng())
      const path=F.curve(h,h.vec(Math.cos(az)*.01,0,Math.sin(az)*.01),az,lean,l,3,.12,rng)
      const lvl=i%3===0?0:i%3===1?1:2
      b.stalk(path,[.0016,.0013,.0011,.001],scape,lvl,3,.2,path[0])
      F.berry(b,h,path[path.length-1],.008,head,lvl,.4,.7)
    }
  }
}

// altura, umidade, perturbação, maturidade, capim, espécies.
export const communities={
  // Cerrado sentido restrito: árvores tortas espaçadas sobre capim nativo.
  // A primeira espécie da lista pesa mais na mistura: o capim vem primeiro
  // para as árvores ficarem espaçadas, como na savana.
  cerradoTipico:community(6,.32,.14,.62,.32,['capimBarbaDeBode','pequizeiro','ipeAmarelo','barbatimao','lobeira']),
  // Campo rupestre: afloramentos de quartzito com canela-de-ema e sempre-vivas.
  campoRupestre:community(1.2,.28,.1,.55,.22,['sempreViva','canelaDeEma','capimBarbaDeBode']),
  // Vereda: buritis sobre campo úmido. O barba-de-bode é capim de chão seco
  // e queimado; no brejo entram o campo baixo alagadiço, o capim-rabo-de-burro
  // (solo encharcado, laje que represa água) e a macega-estaladeira.
  vereda:community(14,.72,.06,.6,.42,['campoNativo','capimRaboDeBurro','macega','buriti'])
}
