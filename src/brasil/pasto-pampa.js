import {profile,tree,community,species,family,reference} from './perfil.js'
import * as F from './formas.js'

// Pasto e pampa: as gramíneas do pasto plantado (braquiária, colonião), o
// cupinzeiro que pontua o pasto sujo, o campo nativo baixo do Pampa com a
// macega e a marcela, o butiazal e a corticeira dos banhados.
//
// Contrato do módulo de bioma (ver src/brasil/LEIA-ME.md):
// profiles: id -> perfil (perfil.js); taxa: id -> nome científico;
// shapes: id -> (b,rng,h,variant,compact)=>void (construtor realista);
// communities: id -> community(...) para createBiome.

const tau=Math.PI*2
const G='pastoPampa'

export const profiles={
  braquiaria:profile(G,'Braquiária','pasto',.8,.42,.18,.36,4,9,0x4f8a3a,0xc8b46a,false,{evergreen:true}),
  capimColoniao:profile(G,'Capim-colonião','pasto',1.8,.85,.38,.3,6,13,0x4c8a3c,0xc4a860,false,{evergreen:true}),
  // Montículo de terra: não verga ao vento (flex 0) nem seca. pitch 7: ~250
  // montículos/ha, já alto; pasto degradado costuma ter de 50 a 300.
  cupinzeiro:profile(G,'Cupinzeiro','pasto',.95,7,.7,0,7,16,0xa4553a,0xa4553a,false,{evergreen:true,mound:true}),
  campoNativo:profile(G,'Campo nativo','pasture',.22,.2,.07,.42,3,7,0x7f9a6a,0xc2b27a,false,{evergreen:true}),
  macega:profile(G,'Macega-estaladeira','pampa',1.5,.9,.32,.3,5,12,0x6f8a5a,0xc9b98e,false,{evergreen:true}),
  // Capim-caninha: a "macega" do campo seco do Pampa, cespitoso, ~0,9 m.
  capimCaninha:profile(G,'Capim-caninha','pampa',.9,.6,.22,.32,4,10,0x6f8c63,0xb9a27a,false,{evergreen:true}),
  butia:tree(G,'Butiá','pampa',4.2,5.5,0x86a39c,0x8f9a86,{blooms:true}),
  marcela:profile(G,'Marcela','pampa',.65,.5,.14,.18,4,9,0x9fa892,0xb5a978,true,{evergreen:true}),
  corticeira:tree(G,'Corticeira-do-banhado','banhado',6.5,7.5,0x4f7f3d,0x8d8a45,{blooms:true,dormant:true,evergreen:false})
}

export const taxa={
  braquiaria:species('Urochloa brizantha'),
  capimColoniao:species('Megathyrsus maximus'),
  cupinzeiro:reference('Cornitermes cumulans'),
  campoNativo:family('Poaceae'),
  macega:species('Saccharum angustifolium'),
  capimCaninha:species('Andropogon lateralis'),
  butia:species('Butia odorata'),
  marcela:species('Achyrocline satureioides'),
  corticeira:species('Erythrina crista-galli')
}

// Colmo reto ou arqueado a partir de `base`. Retorna o caminho.
function culm(b,h,rng,base,az,lean,length,radius,mat,level=1,birth=.25,bend=0){
  const path=F.curve(h,base,az,lean,length,4,bend,rng)
  b.stalk(path,path.map((_,j)=>radius*(1-.45*j/(path.length-1))),mat,level,3,birth,path[0])
  return path
}

// Folhas basais de touceira: `rise` dá a altura da ponta e `arch` a corcova
// do meio; arch maior que rise/2 faz a folha arquear e cair na ponta.
function leaves(b,h,rng,{count,length,width,mat,center=h.vec(),lean=[.25,.75],droop=.3,level=0,
  levelShare=3,birth=-.1,spread=.05}){
  for(let i=0;i<count;i++){
    const az=i*2.39996+rng()*.7,l=length*(.6+.45*rng())
    const k=lean[0]+(lean[1]-lean[0])*rng()
    const span=l*Math.sin(k*1.4),rise=l*Math.cos(k*1.4)*(1-droop*rng())
    const arch=l*(.12+droop*.35*k)
    const lvl=i%levelShare===0?level:Math.min(2,level+1+(i%levelShare===levelShare-1?1:0))
    const d=h.direction(az)
    const p=center.clone().add(h.vec(d.x*spread*rng(),0,d.z*spread*rng()))
    b.blade(p,az,span,rise,arch,width*(.8+.4*rng()),mat,lvl,4,birth+rng()*.15,width>.012,.15)
  }
}

// Folha do butiá: ráquis fina e arqueada, folíolos rígidos inseridos em V
// (sobem e apontam para a ponta). F.pinnateFrond põe só um terço dos
// folíolos no nível 0 e a folha some de longe; aqui metade fica no nível 0.
function butiaFrond(b,h,rng,base,az,{length,tilt,droop,leaflets,leafletLength,leafletWidth,mat,rachis,level}){
  const path=F.curve(h,base,az,tilt,length,6,droop,rng)
  b.stalk(path,path.map((_,j)=>.02*(1-.75*j/6)),rachis,level,3,-.2,path[0])
  for(let i=1;i<=leaflets;i++){
    const t=.1+.88*i/leaflets,p=F.along(path,t),d=F.tangent(path,t)
    const a=Math.atan2(d.z,d.x),len=leafletLength*Math.sin(Math.PI*(.12+.85*t))
    const lvl=i%2===0?level:Math.min(2,level+1)
    for(const side of [-1,1]){
      b.blade(p,a+side*(.7+.15*rng()),len*.85,len*(.28+d.y*.3),-len*.06,leafletWidth,mat,lvl,3,-.1)
    }
  }
  return path
}

// Ponto deslocado na direção azimutal.
const out=(h,p,az,r,dy=0)=>{const d=h.direction(az);return p.clone().add(h.vec(d.x*r,dy,d.z*r))}

export const shapes={
  // Touceira de folhas largas e lanceoladas; colmos com panícula de poucos
  // racemos laterais (2 a 6) bem afastados, com espiguetas numa fileira.
  braquiaria(b,rng,h,variant,compact){
    const leaf=h.paint(0x5c9a3e,0xc9b46c,.35,1)
    const stem=h.paint(0x6c9a44,0xc8ae6a,.3,0)
    const head=h.paint(0x7d7d48,0xb79a5c,.3,2)
    const height=[.66,.55,.76][variant]
    leaves(b,h,rng,{count:compact?16:[38,44,32][variant],length:height*.85,width:.028,mat:leaf,
      lean:[.15,.75],droop:.45,spread:.1})
    const culms=compact?3:[6,4,8][variant]
    for(let i=0;i<culms;i++){
      const az=i*tau/culms+rng()*.6,lean=.1+.22*rng()
      const len=height*(1.0+.2*rng())
      const base=out(h,h.vec(),az,.04)
      const path=culm(b,h,rng,base,az,lean,len,.004,stem,i<2?0:1,.25,.1)
      // Colmo folhoso: duas folhas largas que sobem e arqueiam.
      for(const [t,s] of [[.25,1.3],[.5,-1.6]]){
        const p=F.along(path,t)
        b.blade(p,az+s,len*.3,len*.14,len*.08,.024,leaf,t<.3?0:1,4,.1,true,.15)
      }
      // Racemos: alternados, quase horizontais, com espiguetas na face de baixo.
      const racemes=[4,3,5][variant]-(i%2)
      const top=path[path.length-1]
      for(let r=0;r<racemes;r++){
        const t=1-.2*r/racemes,p=F.along(path,t)
        const ra=az+r*2.1+rng()*.4,len2=.08+.04*rng()
        const end=out(h,p,ra,len2*.9,-len2*.25)
        b.thread(p,end,.009,ra,head,r===0?0:1,.4)
        if(!compact)for(let s=1;s<6;s++){
          const q=p.clone().lerp(end,s/6)
          F.berry(b,h,q.add(h.vec(0,-.005,0)),.0065,head,2,.45,1.5)
        }
      }
      b.thread(top,top.clone().add(h.vec(0,.05,0)),.006,az,head,1,.4)
    }
  },
  // Touceira alta e cheia: folhas longas (até 1 m) que sobem e arqueiam; colmos
  // de 1,5 a 2 m com panícula piramidal aberta, ramos em verticilo, arroxeada.
  capimColoniao(b,rng,h,variant,compact){
    const leaf=h.paint(0x4c8a3c,0xc2a85e,.35,1)
    const stem=h.paint(0x6b8a3e,0xc3a764,.3,0)
    const head=h.paint(0x8a5f86,0xb38c74,.35,2)
    const height=[1.75,1.5,2.0][variant]
    leaves(b,h,rng,{count:compact?20:[48,40,56][variant],length:height*.72,width:.026,mat:leaf,
      lean:[.04,.55],droop:.35,spread:.14})
    const culms=compact?4:[7,5,9][variant]
    for(let i=0;i<culms;i++){
      const az=i*tau/culms+rng()*.5,lean=.08+.2*rng()
      const len=height*(.82+.18*rng())
      const base=out(h,h.vec(),az,.06*rng())
      const path=culm(b,h,rng,base,az,lean,len,.006,stem,i<3?0:1,.2,.12)
      // Duas folhas de colmo, longas e pendentes.
      for(const t of [.2,.38,.55]){
        const p=F.along(path,t),a=az+t*9
        b.blade(p,a,len*.3,len*.16,len*.1,.022,leaf,t<.3?0:1,4,.15,true,.15)
      }
      // Panícula: ramos em verticilos, os de baixo mais longos e abertos.
      const top=path[path.length-1],whorls=compact?3:5
      for(let w=0;w<whorls;w++){
        const t=.72+.26*w/whorls,p=F.along(path,t)
        const n=w<2?3:2,blen=.32*(1-w/whorls)+.06
        for(let k=0;k<n;k++){
          const ra=az+k*tau/n+w*.9+rng()*.3
          const tilt=1.0+.35*rng()-w*.08
          const br=F.curve(h,p,ra,tilt,blen,3,.35,rng)
          b.stalk(br,br.map(()=>.0018),head,w<2&&k===0?0:1,3,.4,p)
          if(!compact)for(let s=1;s<=4;s++){
            const q=F.along(br,s/4.4),sa=ra+(s%2?.8:-.8)
            b.thread(q,out(h,q,sa,.025,-.012),.005,sa,head,2,.45)
          }
        }
      }
      b.thread(top,top.clone().add(h.vec(0,.06,0)),.006,az,head,1,.4)
    }
  },
  // Montículo de terra vermelha: domo ou cone irregular, mais largo que alto
  // nos velhos, com torreões e escorridos. Sem folha; tudo é órgão 0.
  cupinzeiro(b,rng,h,variant,compact){
    const earth=h.paint(0xa4553a,0xa4553a,0,0)
    const crust=h.paint(0x8c4a33,0x8c4a33,0,0)
    const height=[.95,.7,1.15][variant]
    const radius=[.5,.6,.45][variant]
    // Perfil arredondado: k alto = domo (meia-bola), k baixo = cone de ponta romba.
    const k=[1.6,2.4,1.4][variant]
    const ph=[rng()*tau,rng()*tau,rng()*tau]
    const lean=(rng()-.5)*.08
    const path=[]
    for(let j=0;j<=12;j++){
      const t=j/12
      path.push(h.vec(lean*t*height,t*height,lean*.5*t*height))
    }
    const prof=t=>Math.max(.05,Math.pow(Math.max(0,1-Math.pow(t,k)),1/k*1.1))
    const shape=(t,a)=>{
      const lumps=1+(.13*Math.sin(3*a+ph[0])+.08*Math.sin(5*a+ph[1]+t*3)+.05*Math.sin(9*a+ph[2]+t*8))*(1-.5*t)
      return radius*prof(t)*lumps
    }
    F.tube(b,h,path,shape,compact?10:18,earth,0,-.2,{shade:(t,a)=>.84+.1*Math.sin(3*a+ph[0])+.12*t})
    // Bossas laterais: um a três domos menores colados no principal.
    const towers=compact?1:[2,1,3][variant]
    for(let i=0;i<towers;i++){
      const a=ph[1]+i*2.1,t=.1+.25*rng()
      const r0=shape(t,a)*.75
      const d=h.direction(a)
      const base=h.vec(d.x*r0,0,d.z*r0)
      const rr=radius*(.42+.12*rng())
      const th=Math.min(height*(t+.3+.2*rng()),rr*(1.3+.5*rng()))
      const tp=[0,.25,.5,.75,1].map(u=>base.clone().add(h.vec(d.x*.06*u,th*u,d.z*.06*u)))
      F.tube(b,h,tp,(u,b2)=>rr*Math.max(.08,Math.sqrt(Math.max(0,1-u*u)))*(1+.12*Math.sin(4*b2+i)),compact?6:10,
        i%2?crust:earth,i===0?0:1)
    }
    // Capim que cresce colado na base, só de perto.
    if(!compact){
      const grass=h.paint(0x5f8f3e,0xc2ad66,.35,1)
      for(let i=0;i<14;i++){
        const az=rng()*tau,r=radius*(1.02+.15*rng())
        const p=out(h,h.vec(),az,r)
        b.blade(p,az+(rng()-.5),.04+.05*rng(),.12+.1*rng(),.02,.008,grass,2,3,-.1)
      }
    }
  },
  // Campo nativo do Pampa: tapete de gramíneas finas e baixas (15–30 cm),
  // verde-acinzentado. Variantes: grama-forquilha (Paspalum, racemo em V),
  // touceirinha azulada (Andropogon) e a mistura com espigas finas.
  campoNativo(b,rng,h,variant,compact){
    const greens=[h.paint(0x7f9a6a,0xc4b27c,.35,1),h.paint(0x8fa478,0xcdbd88,.35,1),h.paint(0x6f8c66,0xb9a877,.35,1)]
    const head=h.paint(0x6d6a52,0xa89268,.3,2)
    const stem=h.paint(0x8a9a6c,0xbfae7a,.3,0)
    const height=[.18,.22,.2][variant]
    const tufts=compact?3:[6,4,5][variant]
    for(let k=0;k<tufts;k++){
      const az=k*2.39996,r=k?.05+.07*rng():0
      const c=out(h,h.vec(),az,r)
      leaves(b,h,rng,{count:compact?8:14,length:height*(.7+.4*rng()),width:variant===1?.004:.006,
        mat:greens[(k+variant)%3],center:c,lean:[.15,.7],droop:.35,spread:.02,levelShare:2})
    }
    const heads=compact?2:[4,5,6][variant]
    for(let i=0;i<heads;i++){
      const az=rng()*tau,base=out(h,h.vec(),az,.04*rng())
      const len=height*(1.15+.35*rng())
      const path=culm(b,h,rng,base,az,.1+.2*rng(),len,.0018,stem,1,.3,.05)
      const top=path[path.length-1]
      if(variant===0){
        // Grama-forquilha: dois racemos em V no topo.
        for(const s of [-.4,.4])b.thread(top,out(h,top,az+s,.035,.045),.005,az+s,head,1,.4)
      }else if(variant===1){
        // Touceirinha: espiga fina, ereta e prateada.
        b.thread(top,top.clone().add(h.vec(0,.06,0)),.006,az,h.paint(0xb9b8a4,0xd6ceb2,.45,2),1,.4)
      }else{
        // Panícula estreita e frouxa.
        for(let s=0;s<3;s++){
          const p=F.along(path,.8+.07*s),a=az+s*2.1
          b.thread(p,out(h,p,a,.02,.02),.004,a,head,s?2:1,.45)
        }
      }
    }
  },
  // Macega/capim-caninha: touceira de folhas estreitas e duras, arqueadas, e
  // colmos acima delas com plumas sedosas prateadas em fuso.
  macega(b,rng,h,variant,compact){
    const leaf=h.paint(0x7a9562,0xbfae84,.3,1)
    const stem=h.paint(0x8a8a5e,0xc5b48a,.3,0)
    const plume=h.paint(0xe4e0d4,0xd9cdb0,.55,2)
    const height=[1.5,1.25,1.75][variant]
    leaves(b,h,rng,{count:compact?22:[50,42,58][variant],length:height*.6,width:.013,mat:leaf,
      lean:[.1,.7],droop:.5,spread:.12})
    const culms=compact?4:[7,5,9][variant]
    for(let i=0;i<culms;i++){
      const az=i*tau/culms+rng()*.6,lean=.06+.18*rng()
      const len=height*(.78+.2*rng())
      const base=out(h,h.vec(),az,.05*rng())
      const path=culm(b,h,rng,base,az,lean,len,.004,stem,i<3?0:1,.25,.06)
      b.blade(F.along(path,.4),az+2,len*.25,len*.05,len*.06,.008,leaf,1,3,.15)
      // Pluma: fuso de fios curtos em volta do eixo, mais largo no terço baixo.
      const p0=F.along(path,.78),top=path[path.length-1]
      const axis=top.clone().sub(p0)
      const n=compact?12:40
      for(let k=0;k<n;k++){
        const t=k/n,p=p0.clone().addScaledVector(axis,t*.92)
        const a=k*2.39996+rng()*.5,w=Math.sin(Math.PI*(.15+.85*t))
        const l=.05+.05*w
        const end=out(h,p,a,l*.32,l)
        b.thread(p,end,.016*(.6+.4*w),a,plume,k%3===0?0:k%3===1?1:2,.4)
      }
      b.thread(top.clone().addScaledVector(axis,-.15),top.clone().add(h.vec(0,.05,0)),.014,az,plume,0,.4)
    }
  },
  // Capim-caninha: touceira densa e mais baixa que a macega, folhas
  // estreitas meio azuladas, colmos finos avermelhados que passam das folhas
  // e terminam em racemos digitados (2 a 4 dedos finos e castanho-arroxeados
  // abrindo do mesmo ponto), sem pluma.
  capimCaninha(b,rng,h,variant,compact){
    const leaf=h.paint(0x6f8c63,0xb9a27a,.3,1)
    const stem=h.paint(0x8c5a46,0xa8805a,.25,0)
    const raceme=h.paint(0x7a4a42,0xb09068,.35,2)
    const height=[.9,.75,1.05][variant]
    leaves(b,h,rng,{count:compact?20:[46,38,54][variant],length:height*.62,width:.006,mat:leaf,
      lean:[.08,.55],droop:.35,spread:.08})
    const culms=compact?5:[11,8,14][variant]
    for(let i=0;i<culms;i++){
      const az=i*2.39996+rng()*.5,lean=.05+.2*rng()
      const len=height*(.82+.2*rng())
      const base=out(h,h.vec(),az,.04*rng())
      const path=culm(b,h,rng,base,az,lean,len,.0022,stem,i<4?0:1,.25,.08)
      // Bainha de folha no meio do colmo.
      if(!compact)b.blade(F.along(path,.45),az+1.7,len*.16,len*.06,len*.03,.005,leaf,2,2,.2)
      // Racemos digitados: dedos finos abrindo do topo do colmo.
      const top=path[path.length-1],d=F.tangent(path,1)
      const fingers=2+((i+variant)%3)
      for(let k=0;k<fingers;k++){
        const a=Math.atan2(d.z,d.x)+(k-(fingers-1)/2)*.55+(rng()-.5)*.2
        const dir=h.direction(a)
        const L=.06+.03*rng()
        const end=top.clone().add(h.vec(dir.x*L*.45,L,dir.z*L*.45))
        b.thread(top,end,.006,a,raceme,k?1:0,.45)
      }
    }
  },
  // Butiá: estipe grosso e curto coberto pelas bases das folhas velhas;
  // coroa densa de folhas pinadas muito recurvadas, azul-acinzentadas;
  // cachos de coquinho amarelo-alaranjado pendurados entre as folhas.
  butia(b,rng,h,variant,compact){
    const bark=h.paint(0x6e6252,0x6e6252,.02,0)
    const stub=h.paint(0x7d6e58,0x7d6e58,.05,0)
    const leaf=h.paint(0x86a39c,0x8f9a86,.16,1)
    const rachis=h.paint(0x9aa58c,0x9a9a84,.08,0)
    const fruit=h.paint(0xf0a52c,0xe8902a,.12,4)
    const stalkMat=h.paint(0xb08a4a,0x9c7a44,.06,0)
    const height=[2.5,1.9,3.1][variant]
    const radius=[.28,.32,.25][variant]
    const lean=[.05,.02,.1][variant]
    const path=F.trunk(b,h,rng,{height,radius,top:radius*.95,lean,mat:bark,sides:9,segments:7,wobble:.015})
    // Bases das folhas (botas) em espiral, apontando para cima e para fora.
    const boots=compact?16:40
    for(let i=0;i<boots;i++){
      const t=.15+.83*i/boots,p=F.along(path,t),a=i*2.39996
      const d=h.direction(a)
      const q=p.clone().add(h.vec(d.x*radius*.9,0,d.z*radius*.9))
      b.blade(q,a,.1,.18,.02,.15,stub,i%2===0?0:1,2,-.2,true,.1)
    }
    // Coroa: folhas arqueadas que caem até abaixo do topo do estipe.
    const top=path[path.length-1]
    const n=compact?12:[24,20,28][variant]
    for(let i=0;i<n;i++){
      const az=i*2.39996+rng()*.3,u=i/n
      butiaFrond(b,h,rng,top,az,{length:(2.3+.4*rng())*(.85+.15*variant/2),tilt:.08+.95*u+rng()*.15,
        droop:1.5+.5*rng(),leaflets:compact?12:26,leafletLength:.5,leafletWidth:.035,mat:leaf,rachis,
        level:u<.7?0:1})
    }
    // Cachos: pedúnculo que sai entre as folhas e pende, com 25 a 40 frutos.
    const bunches=compact?1:[3,2,3][variant]
    for(let k=0;k<bunches;k++){
      const a=rng()*tau+k*2.1
      const p=top.clone().add(h.vec(0,-.12,0))
      const ped=F.curve(h,p,a,1.0,.7,4,1.2,rng)
      b.stalk(ped,ped.map(()=>.018),stalkMat,0,4,.5,p)
      const end=ped[ped.length-1]
      const m=compact?8:34
      for(let f=0;f<m;f++){
        const t=.35+.65*rng(),c=F.along(ped,t)
        const fa=rng()*tau
        F.berry(b,h,out(h,c,fa,.04+.05*rng(),-.03-.08*rng()),.027,fruit,f%3===0?0:1,.6,1.15)
      }
      F.berry(b,h,end.clone().add(h.vec(0,-.05,0)),.03,fruit,1,.6)
    }
  },
  // Marcela: subarbusto de hastes eretas, lanosas e acinzentadas, folhas
  // lineares miúdas; no topo, corimbos de capítulos amarelos miúdos.
  marcela(b,rng,h,variant,compact){
    const stem=h.paint(0xc2c6b2,0xbfb594,.25,0)
    const leaf=h.paint(0xaab49a,0xbdb284,.35,1)
    const flower=h.paint(0xe6c23a,0xc9a64a,.2,3)
    const height=[.62,.5,.72][variant]
    const stems=compact?6:[12,9,15][variant]
    for(let i=0;i<stems;i++){
      const az=i*2.39996+rng()*.4,lean=.08+.28*(i/stems)+.08*rng()
      const len=height*(.82+.2*rng())
      const base=out(h,h.vec(),az,.03*rng())
      const path=culm(b,h,rng,base,az,lean,len*.88,.004,stem,i<4?0:1,-.2,-.1)
      // Folhas estreitas ao longo da haste, mais densas na metade de cima.
      const nl=compact?5:14
      for(let k=0;k<nl;k++){
        const t=.12+.8*k/nl,p=F.along(path,t),a=az+k*2.2
        b.blade(p,a,.04+.03*(1-t),.035,.008,.009,leaf,k%3===2?1:0,2,0)
      }
      // Corimbo: três a cinco pedicelos curtos que abrem em taça.
      const top=path[path.length-1]
      const ped=compact?2:3+(i%3)
      for(let k=0;k<ped;k++){
        const a=az+k*tau/ped+rng()*.5
        const tip=out(h,top,a,.03+.02*rng(),.035+.015*rng())
        b.stalk([top,tip],[.002,.0015],stem,1,3,.3,top)
        const heads=compact?2:5
        for(let f=0;f<heads;f++){
          const c=out(h,tip,a+f*1.3,.008*f,.004*rng())
          F.berry(b,h,c,.0075,flower,k===0&&f<2?0:f%2?1:2,.5,1.5)
        }
      }
    }
  },
  // Corticeira-do-banhado: tronco curto e tortuoso, de casca grossa, que se
  // abre em galhos baixos e irregulares; folhas trifolioladas; cachos de
  // flores vermelho-coral nas pontas, sobre a folhagem.
  corticeira(b,rng,h,variant,compact){
    const bark=h.paint(0x75664f,0x75664f,.02,0)
    const leaf=h.paint(0x4f7f3d,0x8d8a45,.25,1)
    const flower=h.paint(0xe0352b,0xc82a24,.25,3)
    const calyx=h.paint(0x8a2a22,0x7a2a20,.2,3)
    const height=[6.2,5.4,7.0][variant]
    const tH=height*[.3,.22,.34][variant]
    const lean=[.22,.35,.12][variant]
    const trunkPath=F.trunk(b,h,rng,{height:tH,radius:.26,top:.17,lean,mat:bark,sides:8,segments:6,wobble:.12,flare:.4})
    const top=trunkPath[trunkPath.length-1]
    const tips=[]
    const limbs=compact?4:[5,4,6][variant]
    for(let i=0;i<limbs;i++){
      const az=i*tau/limbs+rng()*.7
      const tilt=.55+.45*rng()
      const len=(height-tH)*(.55+.2*rng())
      const base=F.along(trunkPath,.85+.15*rng())
      const limb=F.curve(h,base,az,tilt,len,4,-.35+.3*rng(),rng)
      b.stalk(limb,limb.map((_,j)=>.09*(1-.7*j/4)),bark,0,6,-.2,limb[0])
      // Galhos secundários tortos e raminhos nas pontas.
      for(let k=0;k<(compact?2:3);k++){
        const s=F.along(limb,.4+.22*k),a=az+(k%2?.9:-.9)+(rng()-.5)*.6
        const sub=F.curve(h,s,a,.7+.4*rng(),len*(.45+.15*rng()),3,-.2+.4*rng(),rng)
        b.stalk(sub,sub.map((_,j)=>.035*(1-.7*j/3)),bark,k===0?0:1,4,-.2,sub[0])
        tips.push({p:sub[sub.length-1],az:a})
        for(const s2 of [-1,1]){
          const tw=F.curve(h,F.along(sub,.55),a+s2*.9,.8,len*.22,2,.2,rng)
          b.stalk(tw,tw.map(()=>.012),bark,1,3,-.2,tw[0])
          tips.push({p:tw[tw.length-1],az:a+s2*.9})
        }
      }
      tips.push({p:limb[limb.length-1],az})
    }
    // Folhagem: tufos de folhas trifolioladas (pecíolo e três folíolos
    // ovais); de longe ficam as folhas maiores do nível 0.
    for(const [i,{p,az}] of tips.entries()){
      const count=compact?5:13
      for(let k=0;k<count;k++){
        const a=az+k*2.39996+rng()*.5
        const lvl=k<4?0:k<7?1:2
        const c=p.clone().add(h.vec((rng()-.5)*.6,(rng()-.25)*.45,(rng()-.5)*.6))
        const pet=out(h,c,a,.07,.02)
        b.stalk([p,c,pet],[.006,.004,.003],leaf,lvl,3,.05,p)
        const L=(lvl===0?.2:.16)*(compact?1.3:1)
        b.blade(pet,a,L,.03,.03,L*.62,leaf,lvl,3,.08,true,.1)
        b.blade(pet,a+1.3,L*.8,.01,.02,L*.55,leaf,lvl,3,.08,true,.1)
        b.blade(pet,a-1.3,L*.8,.01,.02,L*.55,leaf,lvl,3,.08,true,.1)
      }
      // Racemo de flores vermelho-coral, ereto, acima da folhagem.
      if(i%3!==2||rng()<.3){
        const r0=p.clone().add(h.vec(0,.12,0))
        const ax=F.curve(h,r0,az,.3,.45,3,.25,rng)
        b.stalk(ax,ax.map((_,j)=>.008*(1-.5*j/3)),calyx,0,3,.45,r0)
        const nf=compact?5:12
        for(let f=0;f<nf;f++){
          const q=F.along(ax,.1+.9*f/nf),a=az+f*2.39996
          const d=h.direction(a)
          const lvl=f%2===0?0:f%4===1?1:2
          // Estandarte (pétala grande, pendente) e quilha curva: a "crista".
          b.petal(q,h.vec(d.x*.7,-.45,d.z*.7).normalize(),h.vec(-d.z,0,d.x),.085,flower,lvl,.5)
          b.petal(q,h.vec(d.x*.35,.8,d.z*.35).normalize(),h.vec(-d.z,0,d.x),.055,flower,Math.min(2,lvl+1),.5)
        }
      }
    }
  }
}

export const communities={
  // Pasto formado de braquiária com cupinzeiros espalhados.
  pastoBraquiaria:community(.75,.42,.3,.6,.1,['braquiaria','cupinzeiro']),
  // Pasto sujo: braquiária degradada, touceiras de colonião e macega, lobeira
  // (arbusto invasor típico do pasto de cerrado) e muito cupim.
  pastoSujo:community(1.2,.38,.45,.7,.12,['braquiaria','capimColoniao','macega','lobeira','cupinzeiro']),
  // Campo nativo do Pampa: tapete baixo com touceiras de capim-caninha (a
  // "macega" do campo seco) e marcela. A macega-estaladeira é de campo
  // úmido e ficou no banhado.
  pampa:community(.35,.5,.2,.55,.07,['campoNativo','capimCaninha','marcela']),
  // Butiazal: butiás sobre campo nativo.
  butiazal:community(1.2,.5,.18,.65,.07,['butia','campoNativo','marcela']),
  // Banhado: domina o capim alto (macega-estaladeira) e a taboa; as
  // corticeiras ficam na beira, sobre o campo alagadiço, com capim-caninha
  // onde a água fica estagnada só parte do ano (Primavesi, Cap. X).
  banhado:community(1.6,.75,.12,.6,.15,['macega','taboa','corticeira','campoNativo','capimCaninha'])
}
