import {profile,tree,community,species} from './perfil.js'
import * as F from './formas.js'

// Contrato do módulo de bioma (ver src/brasil/LEIA-ME.md):
// profiles: id -> perfil (perfil.js); taxa: id -> nome científico;
// shapes: id -> (b,rng,h,variant,compact)=>void (construtor realista);
// communities: id -> community(...) para createBiome.
//
// Pantanal: baías com aguapé e camalotes, margens de taboa, carandazais nos
// campos alagáveis e cordilheiras (cordões de mata mais altos) com piúva e
// acuri.
// Flutuantes têm raiz em y=0, que é a lâmina d'água.

const tau=Math.PI*2

export const profiles={
  aguape:profile('pantanal','Aguapé','baia',.45,.42,.18,.14,3,8,0x3f8f3c,0x8f9a45,true,
    {floating:true,evergreen:true}),
  camalote:profile('pantanal','Camalote','baia',.55,1.9,.9,.12,6,14,0x5a8a38,0x9c9450,true,
    {floating:true,evergreen:true}),
  caranda:tree('pantanal','Carandá','carandazal',12,6.5,0x7f9c8c,0x9ea283),
  // Acuri: palmeira de estipe grosso das cordilheiras e capões (chão que
  // não alaga). Folhas pinadas enormes, quase eretas.
  acuri:tree('pantanal','Acuri','cordilheira',8,6,0x5a7a3a,0x7a8040),
  // Caducifólia: perde a folha na seca e floresce sem folha (junho a agosto).
  piuva:tree('pantanal','Piúva','cordilheira',12,7.5,0x4d7a34,0x8c7d3c,{blooms:true,evergreen:false,dryBloom:true}),
  taboa:profile('pantanal','Taboa','brejo',2.2,.38,.14,.22,4,10,0x5b8a3c,0xa58e4c,false,{evergreen:true})
}

export const taxa={
  aguape:species('Pontederia crassipes'),
  camalote:species('Pontederia azurea'),
  caranda:species('Copernicia alba'),
  acuri:species('Attalea phalerata'),
  // A piúva do Pantanal é o ipê-roxo H. impetiginosus; H. heptaphyllus é o
  // ipê-roxo-de-sete-folhas do Sul e Sudeste.
  piuva:species('Handroanthus impetiginosus'),
  taboa:species('Typha domingensis')
}

// Pecíolo do aguapé: sai deitado da roseta, incha num bulbo esponjoso (o
// flutuador) e sobe até a lâmina arredondada e brilhante.
function aguapeLeaf(b,h,rng,base,az,{size,bulb=1,mat,stalk,level=0,birth=-.1,round=true}){
  const path=F.curve(h,base,az,1.25,size*1.25,4,-1.05,rng)
  F.tube(b,h,path,t=>size*(.035+.11*bulb*Math.max(0,Math.sin(Math.PI*Math.min(1,t*1.35)))**1.6),5,stalk,level,birth,{cap:false})
  const tip=path[path.length-1]
  const lamina=round?size*.62:size*.9
  b.blade(tip,az+(rng()-.5)*.3,lamina*.5,lamina*.75,lamina*.06,round?lamina*.95:lamina*.45,mat,level,4,birth+.05,true,.3)
  return tip
}

// Espiga de flores lilás: pétalas largas e a pétala de cima com a mancha
// amarela (guia de néctar). Uma massa lilás no nível 0 segura a silhueta.
function aguapeSpike(b,h,rng,base,{height,flowers=9,lilac,spot,stalk,level=1,compact}){
  const az=rng()*tau,d=h.direction(az)
  const top=base.clone().add(h.vec(d.x*height*.06,height,d.z*height*.06))
  b.stalk([base.clone(),base.clone().lerp(top,.6),top],[.009,.007,.005],stalk,0,4,.35)
  const lo=base.clone().lerp(top,.78)
  F.tube(b,h,[lo,lo.clone().lerp(top,.5),top.clone().add(h.vec(0,.03,0))],
    t=>.032*Math.sin(Math.PI*(.15+.8*t)),5,lilac,0,.5)
  if(compact)return
  for(let i=0;i<flowers;i++){
    const t=i/(flowers-1),a=i*2.39996+az
    const c=lo.clone().lerp(top,t).add(h.vec(0,.01,0))
    const out=h.direction(a)
    const n=out.clone().multiplyScalar(.8).add(h.vec(0,.6,0)).normalize()
    const lvl=i%2?level:Math.min(2,level+1)
    for(let k=0;k<5;k++){
      const pa=a+(k-2)*1.25,pd=h.direction(pa).add(h.vec(0,.25,0)).normalize()
      b.petal(c,pd,n,.028,lilac,lvl,.5)
    }
    // Pétala superior com o olho amarelo emoldurado de azul-violeta.
    const up=h.vec(0,1,0).addScaledVector(out,.3).normalize()
    b.petal(c.clone().addScaledVector(n,.004),up,n,.032,lilac,lvl,.5)
    b.petal(c.clone().addScaledVector(n,.007).addScaledVector(up,.012),up,n,.011,spot,lvl,.5)
  }
}

// Leque de palmeira no plano do pecíolo. F.fanFrond deita todos os segmentos
// na horizontal; aqui o leque acompanha a inclinação da folha, e a copa vira
// um globo de leques em pé, de lado e pendentes, como no carandá.
function fanLeaf(b,h,rng,base,az,tilt,{length,petiole=.55,radius=.62,segments=15,mat,stalk,level=0,birth=-.2}){
  const path=F.curve(h,base,az,tilt,petiole*length,3,.12,rng)
  b.stalk(path,path.map(()=>.02*length),stalk,level,3,birth,path[0])
  const tip=path[path.length-1],d=F.tangent(path,1)
  const side=h.vec(-d.z,0,d.x)
  if(side.lengthSq()<1e-6)side.set(1,0,0)
  side.normalize()
  const L=radius*length
  for(let i=0;i<segments;i++){
    const th=(i/(segments-1)-.5)*2.7
    const v=d.clone().multiplyScalar(Math.cos(th)).addScaledVector(side,Math.sin(th))
    v.y-=.18*Math.abs(Math.sin(th))+.08
    v.normalize()
    const lvl=i%2?Math.min(2,level+1):level
    b.blade(tip,Math.atan2(v.z,v.x),Math.hypot(v.x,v.z)*L*(.85+.2*rng()),v.y*L,-.06*L,.16*L,mat,lvl,2,birth+.05)
  }
  return path
}

export const shapes={
  // Aguapé: roseta flutuante de 6 a 10 folhas, pecíolos com bulbo e espiga lilás.
  aguape(b,rng,h,variant,compact){
    const leaf=h.paint(0x3f9a3e,0x7f9a3e,.2,1)
    const stalk=h.paint(0x5aa44a,0x8fa24c,.3,0)
    const lilac=h.paint(0xb294e0,0xa28ad0,.35,3)
    const spot=h.paint(0xf2c51a,0xe8b81a,.2,3)
    const root=h.paint(0x3b3025,0x3b3025,.1,0)
    const size=[.24,.2,.27][variant]
    const n=compact?5:[8,7,10][variant]
    const base=h.vec(0,.0,0)
    for(let i=0;i<n;i++){
      const az=i*2.39996+variant*.7+rng()*.3
      const inner=i>=n-3
      aguapeLeaf(b,h,rng,base,az,{size:size*(inner?.75:1)*(.85+.3*rng()),bulb:inner?.6:1,mat:leaf,stalk,
        level:i<5?0:1,birth:-.1+i*.02})
    }
    // Estolão com uma roseta filha (variante 1 e 2): o aguapé se espalha assim.
    if(variant>0&&!compact){
      const az=1.3+variant,d=h.direction(az),far=h.vec(d.x*size*2.4,0,d.z*size*2.4)
      b.stalk([base.clone(),base.clone().lerp(far,.5).add(h.vec(0,.015,0)),far],[.008,.007,.006],stalk,1,4,.2)
      for(let i=0;i<4;i++)aguapeLeaf(b,h,rng,far,az+i*1.7,{size:size*.55,bulb:1.1,mat:leaf,stalk,level:1,birth:.1})
    }
    // Raízes plumosas escuras logo abaixo da lâmina d'água.
    if(!compact)for(let i=0;i<6;i++){
      const az=rng()*tau,d=h.direction(az)
      b.thread(h.vec(0,-.005,0),h.vec(d.x*.05,-.12-.08*rng(),d.z*.05),.02,az,root,2,-.2)
    }
    const spikes=[1,1,2][variant]
    for(let s=0;s<spikes;s++)aguapeSpike(b,h,rng,h.vec((rng()-.5)*.03,0,(rng()-.5)*.03),
      {height:[.4,.34,.44][variant]*(s?.85:1),flowers:compact?0:[9,7,10][variant],lilac,spot,stalk,compact})
  },

  // Camalote (baceiro): ilha flutuante de capim, aguapés, aguapé-de-baraço e
  // matéria morta entrelaçada. Baixa e larga, com bordas irregulares.
  camalote(b,rng,h,variant,compact){
    const mat=h.paint(0x5b5232,0x6f6238,.1,6)
    const runner=h.paint(0x6f8a45,0x8c8346,.2,0)
    const grass=h.paint(0x5f9a3c,0xb0a258,.35,1)
    const leaf=h.paint(0x3f9640,0x82984a,.2,1)
    const blue=h.paint(0x8a7ad8,0x7d72c8,.35,3)
    const spot=h.paint(0xf2c51a,0xe8b81a,.2,3)
    const R=[.95,.75,1.1][variant]
    const stretch=[1.25,1,1.4][variant]
    const lobe=a=>R*(.82+.12*Math.sin(a*3+variant)+.08*Math.cos(a*5+variant*2))
    const at=(a,r)=>h.vec(Math.cos(a)*r*stretch,0,Math.sin(a)*r)
    // Tapete de matéria morta: disco baixo e abaulado.
    const sides=compact?10:16
    const c=b.point(h.vec(0,.12,0),h.vec(0,1,0),mat,.5,0,1,h.vec(),0,-.2)
    for(let i=0;i<sides;i++){
      const a=i*tau/sides,p=at(a,lobe(a)).add(h.vec(0,.015+.02*rng(),0))
      b.point(p,h.vec(Math.cos(a)*.3,1,Math.sin(a)*.3).normalize(),mat,1,0,.8,h.vec(),0,-.2)
    }
    b.fan(c,sides,0)
    // Estolões e caules entrelaçados por cima do tapete.
    const runners=compact?6:16
    for(let i=0;i<runners;i++){
      const a=rng()*tau,a2=a+Math.PI+(rng()-.5)*1.6
      const p=at(a,lobe(a)*(.5+.5*rng())).add(h.vec(0,.05,0)),q=at(a2,lobe(a2)*(.4+.5*rng())).add(h.vec(0,.05,0))
      const m=p.clone().lerp(q,.5).add(h.vec(0,.04+.04*rng(),0))
      b.stalk([p,m,q],[.012,.014,.01],runner,i<4?0:1,3,-.2)
    }
    // Touceiras de capim (capim-mimoso-do-brejo, canarana) por cima.
    const tufts=compact?4:[8,7,10][variant]
    for(let i=0;i<tufts;i++){
      const a=i*tau/tufts+rng()*.6,center=at(a,lobe(a)*(.25+.45*rng())).add(h.vec(0,.05,0))
      F.tussock(b,h,rng,{count:compact?8:18,height:.32+.16*rng(),width:.012,spread:.7,mat:grass,center,
        seedHeads:compact?0:2,head:.06,headMat:h.paint(0xa89a5a,0xc4ae6a,.3,2)})
    }
    // Rosetas de aguapé e de aguapé-de-baraço (folhas mais longas, sem bulbo).
    const rosettes=compact?5:[13,11,16][variant]
    for(let i=0;i<rosettes;i++){
      const a=i*2.39996+variant,center=at(a,lobe(a)*(.1+.75*Math.sqrt(rng()))).add(h.vec(0,.05,0))
      const azurea=i%2===1
      const leaves=compact?3:5
      for(let k=0;k<leaves;k++)aguapeLeaf(b,h,rng,center,k*tau/leaves+rng(),{size:azurea?.2:.17,bulb:azurea?.15:.9,
        mat:leaf,stalk:runner,level:k<2?0:1,round:!azurea})
      if(azurea&&i<8)aguapeSpike(b,h,rng,center,{height:.38+.08*rng(),flowers:compact?0:6,lilac:blue,spot,stalk:runner,compact})
    }
  },

  // Carandá: estipe fino e reto, a parte baixa áspera com as bases das folhas
  // velhas, e a copa pequena e redonda de leques verde-acinzentados.
  caranda(b,rng,h,variant,compact){
    const bark=h.paint(0x8a8274,0x8a8274,.02,0)
    const rough=h.paint(0x6e6050,0x6e6050,.04,0)
    const leaf=h.paint(0x7fa093,0x93a184,.18,1)
    const stalk=h.paint(0x7f8a66,0x8f8a68,.06,0)
    const dead=h.paint(0x9a8a66,0x8a7a58,.1,6)
    const height=[12,10,13.5][variant]
    const path=F.trunk(b,h,rng,{height,radius:.17,top:.14,lean:[.012,.03,.02][variant],mat:bark,sides:7,segments:7,wobble:.012})
    // Copa em globo: leques de todos os ângulos, dos novos eretos aos velhos
    // pendentes, e algumas folhas secas penduradas por baixo.
    const top=path[path.length-1]
    const n=compact?14:[26,22,28][variant],len=[2.3,2.1,2.5][variant]
    for(let i=0;i<n;i++){
      const az=i*2.39996+rng()*.3,u=i/n
      const tilt=.15+2.0*u+(rng()-.5)*.2
      fanLeaf(b,h,rng,top,az,tilt,{length:len*(.85+.25*rng())*(u>.85?.9:1),
        segments:compact?9:15,mat:u>.92&&!compact?dead:leaf,stalk,level:i%3===2?1:0})
    }
    // Bases de pecíolo persistentes, em espiral, na metade de baixo.
    const rows=compact?5:14
    const reach=[.5,.62,.42][variant]
    for(let j=0;j<rows;j++){
      const t=.04+reach*j/rows,p=F.along(path,t)
      const per=compact?2:4
      for(let k=0;k<per;k++){
        const az=j*.9+k*tau/per,d=h.direction(az)
        const r=.15*(1-.15*t)
        const s=p.clone().add(h.vec(d.x*r*.8,0,d.z*r*.8))
        const e=s.clone().add(h.vec(d.x*.2,.15,d.z*.2))
        b.stalk([s,e],[.055,.015],rough,k%2&&j%2?1:0,4,-.2)
      }
    }
    // Inflorescências longas e ramificadas saindo da copa (perto).
    if(!compact){
      for(let i=0;i<2+variant;i++){
        const az=rng()*tau
        const inf=F.curve(h,top,az,.9,1.6,4,.6,rng)
        b.stalk(inf,inf.map((_,j)=>.02*(1-.6*j/(inf.length-1))),stalk,1,3,.4)
        for(let k=1;k<5;k++){
          const p=F.along(inf,k/5),d=h.direction(az+(k%2?.8:-.8))
          b.thread(p,p.clone().add(h.vec(d.x*.35,-.2,d.z*.35)),.015,az,h.paint(0xc8b86a,0x3a3028,.2,4),2,.5)
        }
      }
    }
  },

  // Acuri: estipe grosso e curto, coberto de bases de folha velhas em
  // espiral; coroa de folhas pinadas enormes, quase eretas e arqueadas só na
  // ponta, folíolos num plano só; cachos pesados de cocos marrom-alaranjados.
  acuri(b,rng,h,variant,compact){
    const bark=h.paint(0x6e6252,0x6a5e50,.03,0)
    const sheath=h.paint(0x7a6a50,0x6e5e46,.05,0)
    const leaf=h.paint(0x557a36,0x6e7e3e,.25,1)
    const rachis=h.paint(0x8a8a52,0x8a8050,.08,0)
    const dead=h.paint(0x9a8a62,0x8a7a56,.1,6)
    const nut=h.paint(0xb06a2a,0x8a5226,.1,4)
    const stalkM=h.paint(0x8a7a4a,0x7a6a40,.06,0)
    const H=[8,7,9][variant]
    const stipe=H*[.5,.42,.56][variant]
    const path=F.trunk(b,h,rng,{height:stipe,radius:.3,top:.27,lean:[.015,.03,.02][variant],mat:bark,sides:9,segments:6,wobble:.012})
    const top=path[path.length-1]
    // Bainhas velhas presas ao estipe em espiral, da base até a coroa.
    const rows=compact?6:16
    for(let j=0;j<rows;j++){
      const t=.08+.9*j/rows,p=F.along(path,t),per=compact?3:5
      for(let k=0;k<per;k++){
        const az=j*.75+k*tau/per,d=h.direction(az)
        const s=p.clone().add(h.vec(d.x*.24,0,d.z*.24))
        const e=s.clone().add(h.vec(d.x*.22,.28,d.z*.22))
        b.stalk([s,e],[.08,.03],sheath,k%2&&j%2?1:0,4,-.2)
      }
    }
    // Coroa: folhas longas, as de dentro quase verticais, folíolos regulares.
    const n=compact?10:[16,14,18][variant]
    for(let i=0;i<n;i++){
      const az=i*2.39996+rng()*.3,u=i/n
      const tilt=.12+1.0*u+rng()*.12
      const old=u>.9&&!compact
      F.pinnateFrond(b,h,rng,top,az,{length:H*.62*(.85+.25*rng()),tilt,droop:.55+.4*u,leaflets:compact?16:34,
        leafletLength:.85,leafletWidth:.05,mat:old?dead:leaf,rachis:old?dead:rachis,level:i%3===2?1:0,birth:-.2})
    }
    // Cachos de cocos pendurados entre as bases das folhas.
    const bunches=compact?1:[2,1,3][variant]
    for(let c=0;c<bunches;c++){
      const az=rng()*tau+c*2.2,d=h.direction(az)
      const s=top.clone().add(h.vec(d.x*.3,-.15-.2*c,d.z*.3))
      const e=s.clone().add(h.vec(d.x*.45,-.4,d.z*.45))
      b.stalk([s,e],[.05,.035],stalkM,0,4,.5)
      const nn=compact?8:22
      for(let k=0;k<nn;k++){
        const a=k*2.39996,y=-(k/nn)*.6
        const p=e.clone().add(h.vec(Math.cos(a)*(.12+.05*rng()),y,Math.sin(a)*(.12+.05*rng())))
        F.berry(b,h,p,.055,nut,k<8?0:1,.62,1.25)
      }
    }
  },

  // Piúva (ipê-roxo): tronco reto, copa arredondada e aberta. Os indivíduos
  // não florescem juntos: v0 em folha (folhas digitadas), v1 em plena
  // florada sem folha (a seca), v2 no fim da florada com folhas novas.
  piuva(b,rng,h,variant,compact){
    const bark=h.paint(0x6b6157,0x6b6157,.02,0)
    const foliage=h.paint(0x4e7d36,0x8a7c3a,.12,1)
    const young=h.paint(0x7fa045,0x9a8a40,.15,1)
    const pink=h.paint(0xd35aa6,0xc05096,.3,3)
    const pale=h.paint(0xe98ac4,0xd477b2,.3,3)
    const trunkH=[5.5,5,6][variant]
    const path=F.trunk(b,h,rng,{height:trunkH,radius:.34,top:.22,lean:.04,segments:6,mat:bark,sides:8,wobble:.03,flare:.5})
    const top=path[path.length-1]
    // Três pernadas grossas antes da copa.
    const forks=[]
    for(let i=0;i<3;i++){
      const az=i*tau/3+variant,br=F.branch(b,h,rng,top,az,.5,2.6,.17,bark,0,.15)
      forks.push(br[br.length-1])
    }
    const bloom=variant>0,leafy=variant!==1
    // Ramos: de cada pernada saem 4 ramos abertos e cada um se divide em 2.
    // Um líder central sobe acima das pernadas e fecha o domo da copa.
    const tips=[]
    const leader=F.branch(b,h,rng,top,rng()*tau,.12,3.6,.14,bark,0,.1)
    for(let k=0;k<(compact?2:4);k++){
      const s=F.branch(b,h,rng,F.along(leader,.45+.15*k),k*1.9+variant,.7+.2*rng(),1.6,.04,bark,0,.3)
      tips.push(s[s.length-1])
    }
    tips.push(leader[leader.length-1])
    for(const [i,f] of forks.entries()){
      const nb=compact?3:4
      for(let k=0;k<nb;k++){
        const az=k*tau/nb+i*.8+rng()*.5,tilt=k%2?.25+.3*rng():.6+.35*rng()
        const br=F.branch(b,h,rng,f,az,tilt,[2.4,2.7,2.5][variant]*(.8+.3*rng()),.07,bark,0,.35)
        const end=br[br.length-1]
        tips.push(end,F.along(br,.7),F.along(br,.45))
        for(const side of [-1,1]){
          const sub=F.branch(b,h,rng,F.along(br,.5),az+side*.7,tilt+.2,1.4,.035,bark,0,.25)
          tips.push(sub[sub.length-1],F.along(sub,.5))
        }
      }
    }
    // Folhas digitadas (5 folíolos em mão aberta) em massa nas pontas.
    if(leafy)for(const [k,tip] of tips.entries()){
      if(variant===2&&k%3===0)continue
      const sprays=compact?2:4
      for(let s=0;s<sprays;s++){
        const c=tip.clone().add(h.vec((rng()-.5)*1.4,(rng()-.4)*1.3,(rng()-.5)*1.4))
        const lvl=s<2?0:s<3?1:2
        const az0=rng()*tau,lift=(rng()-.5)*.5
        for(let q=0;q<5;q++){
          const az=az0+(q-2)*.6
          b.blade(c,az,.7*(q===2?1:.8),lift+.1*(rng()-.5),-.08,.26,variant===2?young:foliage,lvl,2,.05+rng()*.1,true,.2)
        }
      }
    }
    // Cachos de flores em trombeta: nuvem de pétalas rosa-arroxeadas, a
    // maior parte no nível 0 para a copa ficar rosa de longe.
    if(bloom)for(const [k,tip] of tips.entries()){
      if(variant===2&&k%2)continue
      const groups=compact?1:variant===1?2:1
      for(let g=0;g<groups;g++){
        const c=tip.clone().add(h.vec((rng()-.5)*1.1,(rng()-.3)*.9,(rng()-.5)*1.1))
        const count=compact?5:12
        for(let q=0;q<count;q++){
          const a=rng()*tau,d=h.direction(a).add(h.vec(0,(rng()-.3)*1.4,0)).normalize()
          const n=h.vec(-d.y*Math.cos(a),Math.hypot(d.x,d.z),-d.y*Math.sin(a)).normalize()
          const p=c.clone().addScaledVector(d,.12*rng())
          b.petal(p,d,n,.34,q%3?pink:pale,q<8?0:1,.5,p,true)
          if(!compact&&q%2)b.petal(p,d,h.vec().crossVectors(d,n).normalize(),.3,pink,q<8?1:2,.5,p,true)
        }
      }
    }
  },

  // Taboa: touceira de folhas lineares eretas, mais alta e esguia que a
  // Typha latifolia, e espiga feminina canela, fina, com um vão nu até a
  // espiga masculina (traço de T. domingensis).
  taboa(b,rng,h,variant,compact){
    const green=h.paint([0x5a8d3e,0x4f8640,0x62923f][variant],0xa08c4c,.6,9)
    const pale=h.paint(0x7aa04a,0xb8a25a,.6,9)
    const stem=h.paint(0x72954f,0xa08350,.4,0)
    const spike=h.paint(0x8a5530,0x7a4a2a,.2,2)
    const male=h.paint(0xc9a35c,0xb08e50,.4,2)
    const shoots=[3,2,4][variant]
    for(let s=0;s<shoots;s++){
      const a=s*2.4+variant,d=h.direction(a)
      const root=h.vec(d.x*.06*s,-.01,d.z*.06*s)
      const leaves=compact?5:[12,13,11][variant]
      for(let i=0;i<leaves;i++){
        const az=a+(i-leaves/2)*.3+(rng()-.5)*.5
        const tall=(1.7+.55*rng())*(1-.08*s)
        const lean=.06+.14*rng()+(i===0||i===leaves-1?.16:0)
        b.blade(root,az,tall*lean,tall,tall*.03,.024,i%3===2?pale:green,i%2?Math.min(2,1+(i%3===0?0:1)):0,6,-.1+i*.02,true,.15)
      }
      // Escapo floral com espigas (nem todo broto floresce).
      if(s===0||(s===1&&variant!==1)){
        const h0=[2.25,2.05,2.4][variant]*(s?.92:1)
        const lean=.06+.04*s
        const top=h.vec(root.x+d.x*lean,h0,root.z+d.z*lean)
        const at=t=>root.clone().lerp(top,t)
        b.stalk([root,at(.4),at(.8),top],[.011,.009,.006,.003],stem,0,4,.2)
        // Espiga feminina: 25–30 cm, fina, canela; vão de ~3 cm; masculina acima.
        const f0=at(.72),f1=at(.84),m0=at(.855),m1=at(.95)
        F.tube(b,h,[f0,f0.clone().lerp(f1,.15),f0.clone().lerp(f1,.85),f1],
          t=>.017*(t<.15?.6+t*2.6:t>.85?.6+(1-t)*2.6:1),6,spike,0,.4)
        F.tube(b,h,[m0,m0.clone().lerp(m1,.5),m1],t=>.007*(1-.4*t),4,male,1,.45)
      }
    }
  }
}

// Comunidades: baía (água aberta com flutuantes e margem de taboa), carandazal
// (palmeiras sobre campo alagável com capim) e cordilheira (cordão de mata).
// O capim do carandazal vem do parâmetro `grass` (tapete do motor realista):
// no campo low poly, misturar capim com árvores impede as árvores de entrar.
export const communities={
  baiaPantaneira:community(.6,.95,.05,.5,.05,['aguape','camalote']),
  brejoDeTaboa:community(2.2,.88,.08,.6,.12,['taboa','aguape']),
  carandazal:community(10,.7,.12,.7,.42,['caranda']),
  // Cordilheira: mata de cerradão com piúva, acuri (a palmeira típica das
  // cordilheiras e capões) e ipê-amarelo; o carandá fica na borda que
  // encosta no campo alagável.
  cordilheira:community(11,.5,.1,.85,.22,['piuva','acuri','ipeAmarelo','caranda'])
}
