import * as L from '../formas.js'
import {Vector3} from 'three'

// Cerrado em low poly. id -> (lb,rng,{variant,growth,season,profile})=>void.
// Ver src/brasil/LEIA-ME.md. Na flora brasileira 'winter' é a seca.

const tau=Math.PI*2
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const seca=s=>s==='winter'

// Caminho tortuoso com mudanças bruscas de rumo (galhos do cerrado).
function torto(rng,base,az,tilt,length,segments=3,kink=.45,rise=0){
  const pts=[base.clone()],side=rng()<.5?-1:1
  for(let i=1;i<=segments;i++){
    const zig=(i%2?1:-1)*side
    const a=az+zig*kink*(.5+.6*rng())
    const t=Math.max(.04,Math.min(1.45,tilt+zig*kink*.4*rng()+(rng()-.5)*kink*.4-rise*i))
    pts.push(pts[i-1].clone().addScaledVector(L.dir(a,t),length/segments*(.8+.4*rng())))
  }
  return pts
}

function galho(lb,rng,base,az,tilt,length,radius,color,{segments=3,kink=.4,rise=0,sides=4}={}){
  const pts=torto(rng,base,az,tilt,length,segments,kink,rise)
  lb.prism(pts,pts.map((_,j)=>radius*(1-.6*j/(pts.length-1))),sides,color,{cap:true})
  return pts
}

// Árvore tortuosa: tronco inclinado de 6 lados e galhos primários em
// alturas diferentes. Devolve as pontas {p, az}.
function arvoreTorta(lb,rng,{height,trunk,radius,spread,mains=4,second=1,bark,kink=.6,lean=.25,start=.7,crown=spread*.35,open=.45}){
  const az0=rng()*tau
  const tp=torto(rng,vec(),az0,lean,trunk,3,.3)
  lb.prism(tp,tp.map((_,j)=>radius*(1-.3*j/(tp.length-1))*(j===0?1.25:1)),6,bark,{cap:true})
  const tips=[],rise=Math.max(.4,height-trunk-crown*.6)
  for(let i=0;i<mains;i++){
    const az=az0+i*tau/mains+(rng()-.5)*.8,tilt=open+rng()*.45
    const len=Math.hypot(spread*.55,rise)*(.85+.25*rng())
    const s=L.at(tp,start+(1-start)*rng())
    const p=galho(lb,rng,s,az,tilt,len,radius*.45,bark,{kink,rise:.06,segments:3})
    for(let k=0;k<second;k++){
      const q=L.at(p,.35+.5*(k+rng()*.4)/second),az2=az+(k%2?1:-1)*(.7+.6*rng())
      const sub=galho(lb,rng,q,az2,Math.min(1.25,tilt+.3),len*(.42+.18*rng()),radius*.2,bark,{kink,rise:.03,segments:2})
      tips.push({p:sub[sub.length-1],az:az2,small:true})
    }
    tips.push({p:p[p.length-1],az,small:false})
  }
  return tips
}

// Flor estrelada plana (lobeira, canela-de-ema).
function estrela(lb,c,r,color,n=5,centro=null){
  for(let i=0;i<n;i++){
    const a=i*tau/n,b=a+tau/n*.5
    // Ordem anti-horária vista de cima: a face aponta para o céu.
    const tipA=c.clone().add(vec(Math.cos(a)*r,.01,Math.sin(a)*r))
    const mid=c.clone().add(vec(Math.cos(b)*r*.45,.02,Math.sin(b)*r*.45))
    const tipB=c.clone().add(vec(Math.cos(a+tau/n)*r,.01,Math.sin(a+tau/n)*r))
    lb.tri(c,mid,tipA,color,.06)
    lb.tri(c,tipB,mid,color,.06)
  }
  if(centro)lb.cone(c,c.clone().add(vec(0,r*.6,0)),r*.25,4,centro,{jitter:.04})
}

export const lowpoly={
  // Ipê: na seca, sem folhas e com a copa toda amarela; no resto do ano,
  // copa verde aberta.
  ipeAmarelo(lb,rng,{variant,growth,season}){
    const height=[8,6.6,9.2][variant],spread=height*[.34,.44,.3][variant]
    const tips=arvoreTorta(lb,rng,{height,trunk:height*[.4,.34,.46][variant],radius:[.2,.17,.23][variant],
      spread,mains:[4,5,3][variant],second:2,bark:0x5d5144,kink:.55,lean:.2+.1*variant})
    const florido=seca(season)&&growth>=.7
    const verde=season==='spring'?0x76a243:0x5f8a3c
    const amarelos=[0xf5c518,0xf2b705,0xf8d33a]
    if(seca(season)&&!florido)return
    // Copa aberta de bolotas separadas: amarelas na seca, verdes no resto.
    for(const [i,tip] of tips.entries()){
      const r=spread*(tip.small?.2:.25)
      const c=florido?amarelos[i%3]:i%2?verde:0x6a9445
      lb.blob(tip.p.clone().add(vec(0,r*.3,0)),r,c,{squash:.7,rough:.35})
      if(!tip.small)lb.blob(tip.p.clone().add(vec(Math.cos(tip.az)*r*.7,r*.05,Math.sin(tip.az)*r*.7)),r*.7,
        florido?amarelos[(i+1)%3]:c,{squash:.65,rough:.35})
    }
  },

  // Pequizeiro: copa larga e baixa, verde-escura, com frutos verdes redondos.
  // Semidecíduo: na seca fica só a fração profile.dryLeaves das bolotas.
  pequizeiro(lb,rng,{variant,growth,season,profile}){
    const height=[8,7,9][variant],spread=height*[.55,.62,.48][variant]
    const tips=arvoreTorta(lb,rng,{height,trunk:height*[.3,.26,.34][variant],radius:[.24,.21,.27][variant],
      spread,mains:[5,4,6][variant],second:2,bark:0x4f463c,kink:.65,lean:.25,start:.6,open:.7})
    const dry=seca(season),keep=profile?.dryLeaves??.5
    const verde=dry?0x6a7a38:0x4b7533
    // Copa larga e cheia: bolotas grandes e achatadas que se encostam.
    for(const [i,tip] of tips.entries()){
      const r=spread*(tip.small?.24:.3)
      if(dry&&rng()>keep)continue
      const cor=dry&&rng()<.3?0xa08a3a:i%3?verde:0x58843a
      lb.blob(tip.p.clone().add(vec(0,r*.15,0)),r,cor,{squash:.55,rough:.3})
      if(growth>=.7&&(i+variant)%2===0){
        for(let k=0;k<2;k++){
          const a=tip.az+k*2.2
          lb.blob(tip.p.clone().add(vec(Math.cos(a)*r*.7,-r*.42,Math.sin(a)*r*.7)),.1,0x86a23e,{rough:.08})
        }
      }
    }
  },

  // Barbatimão: arvoreta torta de casca grossa, tufos de folhagem miúda e
  // plana no fim dos ramos, vagens escuras.
  // Semidecíduo: na seca fica só a fração profile.dryLeaves dos tufos.
  barbatimao(lb,rng,{variant,growth,season,profile}){
    const height=[4,3.2,4.8][variant],spread=height*[.42,.52,.36][variant]
    const tips=arvoreTorta(lb,rng,{height,trunk:height*[.36,.3,.4][variant],radius:[.17,.14,.19][variant],
      spread,mains:[3,4,3][variant],second:2,bark:0x5a4636,kink:.8,lean:.3,start:.65,crown:spread*.25})
    const dry=seca(season),keep=profile?.dryLeaves??.45
    const verde=dry?0x8a8a45:0x66853c
    for(const [i,tip] of tips.entries()){
      if(dry&&rng()>keep){
        // Ramo sem folha: só as vagens velhas ficam.
        if(growth>=.7&&i%2===0)lb.prism([tip.p.clone().add(vec(.05,-.04,0)),tip.p.clone().add(vec(.09,-.2,.03))],[.02,.012],4,0x6e5236,{cap:true})
        continue
      }
      // Tufo de folhas bipinadas: bolota baixa e achatada com losangos
      // compridos em roseta saindo por baixo.
      const c=tip.p.clone().add(vec(0,.08,0))
      lb.blob(c,spread*(tip.small?.18:.23),i%2?verde:0x748f42,{squash:.45,rough:.3})
      const n=8
      for(let k=0;k<n;k++){
        const a=k*tau/n+rng()*.4
        lb.leaf(c,L.dir(a,1.3+.2*rng()),spread*(tip.small?.3:.36),.2,verde,{bend:.15,fold:.1})
      }
      if(growth>=.7&&i%2===0)lb.prism([tip.p.clone().add(vec(.05,-.04,0)),tip.p.clone().add(vec(.09,-.2,.03))],[.02,.012],4,0x6e5236,{cap:true})
    }
  },

  // Lobeira: arbusto acinzentado de vários caules, folhas grandes, flores
  // roxas e frutos verdes do tamanho de uma laranja.
  lobeira(lb,rng,{variant,growth,season}){
    const height=[3,2.4,3.5][variant],stems=[3,4,2][variant]
    const folha=seca(season)?0x9aa07a:0x8a9c78
    const tips=[]
    for(let s=0;s<stems;s++){
      const az=s*tau/stems+rng()*.7
      const p=galho(lb,rng,vec((rng()-.5)*.15,0,(rng()-.5)*.15),az,.18+.25*rng(),height*.75,.07,0x7f8070,{kink:.35,rise:.02,sides:5})
      tips.push({p:p[p.length-1],az,path:p})
      for(let k=0;k<2;k++){
        const q=L.at(p,.35+.2*k),az2=az+(k%2?1.3:-1.3)
        const sub=galho(lb,rng,q,az2,.9+.2*rng(),height*.38,.035,0x7f8070,{kink:.3,rise:.1,segments:2})
        tips.push({p:sub[sub.length-1],az:az2,path:sub})
      }
    }
    // Folhagem em bolotas ao longo dos ramos (arbusto cheio, não guarda-chuva).
    for(const [i,tip] of tips.entries()){
      for(const t of [.5,.85])lb.blob(L.at(tip.path,t),height*(t>.6?.11:.09),i%3?folha:0x96a684,{squash:.75,rough:.35})
      for(let k=0;k<3;k++){
        const a=tip.az+(k-1)*1.5
        lb.leaf(L.at(tip.path,.4+.2*k),L.dir(a,1.3),.38,.22,0x93a582,{bend:.15})
      }
      // Flores roxas na casca da bolota, de cone amarelo, legíveis de lado.
      if(growth>=.7&&i%2===0)for(const k of [0,1]){
        const a=tip.az+k*2.6,r=height*.11
        const c=L.at(tip.path,.85).add(vec(Math.cos(a)*r*.9,r*.35,Math.sin(a)*r*.9))
        lb.blob(c,.06,0x7d4fc0,{squash:.6,rough:.15,jitter:.05})
        lb.cone(c.clone().add(vec(0,.02,0)),c.clone().add(vec(Math.cos(a)*.05,.07,Math.sin(a)*.05)),.02,4,0xf2cf2a,{jitter:.04})
      }
      if(growth>=.7&&((i+variant)%2===1||i%3===0)){
        const a=tip.az+1.6,r=height*.1
        lb.blob(L.at(tip.path,.6).add(vec(Math.cos(a)*r,-r*.6,Math.sin(a)*r)),.1,0x8db04e,{rough:.06})
      }
    }
  },

  // Canela-de-ema: hastes escuras em forquilha com tufos de folhas finas e
  // flores lilás nas chuvas.
  canelaDeEma(lb,rng,{variant,growth,season}){
    const height=[1.2,.9,1.5][variant],depth=[2,2,3][variant],base=height*.35
    const folha=seca(season)?0x9c9a72:0x7b9273
    const flor=growth>=.7&&!seca(season)
    function ramo(p,az,tilt,len,r,d){
      const pts=L.path(p,az,tilt,len,2,-.1,rng)
      lb.prism(pts,[r,r*.92,r*.85],5,0x463f3a,{cap:true})
      const end=pts[pts.length-1]
      if(d>0){
        for(const s of [-1,1])ramo(end,az+s*(.9+.5*rng()),Math.min(.85,tilt+.2+.1*rng()),len*(.72+.1*rng()),r*.82,d-1)
        return
      }
      for(let k=0;k<12;k++){
        const a=k*tau/12+rng()*.4
        lb.blade(end,L.dir(a,.5+1*rng()),.22+.08*rng(),.045,folha,{droop:.4})
      }
      if(flor){
        const f=end.clone().add(vec(0,.11,0))
        lb.prism([end.clone().add(vec(0,.03,0)),f],[.004,.003],3,0x6f7a5a,{cap:false})
        lb.blob(f,.035,0xb48ad6,{squash:.5,rough:.15,jitter:.05})
        estrela(lb,f.clone().add(vec(0,.01,0)),.055,0xc49ce0,6)
      }
    }
    const az=rng()*tau
    const tr=L.path(vec(),az,.08+.05*variant,base,2,.05,rng)
    lb.prism(tr,[.075,.065,.058],6,0x463f3a,{cap:true})
    const len=(height-base)/(depth+1)*1.35
    for(const s of [-1,1])ramo(tr[tr.length-1],az+s*(1+.4*rng()),.4+.15*rng(),len,.048,depth-1)
  },

  // Buriti: estipe liso, coroa redonda de leques enormes e cachos de
  // frutos marrom-avermelhados.
  buriti(lb,rng,{variant,growth,season}){
    const height=[18,15.5,20][variant],trunkH=height*.72,kk=height/18
    const pts=L.lowTrunk(lb,rng,{height:trunkH,radius:.27,top:.23,sides:7,segments:4,lean:.02+.015*variant,color:0x8c857a,wobble:.006})
    const top=pts[pts.length-1]
    const verde=seca(season)?0x6a8a4a:0x5d8a45
    const n=[13,11,15][variant]
    for(let i=0;i<n;i++){
      const az=i*2.39996+rng()*.3,tilt=.12+1.55*(i/n)+rng()*.12
      const pet=L.path(top,az,tilt,3.2*kk*(.85+.3*rng()),2,.25,rng)
      lb.prism(pet,[.07,.052,.035],3,0x6f8a48,{cap:false})
      const tip=pet[pet.length-1],d=pet[2].clone().sub(pet[1]).normalize()
      const a0=Math.atan2(d.z,d.x),R=1.9*kk*(.9+.2*rng())
      const segs=13
      for(let k=0;k<segs;k++){
        const s=(k/(segs-1)-.5)*4.4
        const t=Math.min(1.45,Math.acos(Math.max(-1,Math.min(1,d.y)))+.45+.25*Math.abs(s)/2.2)
        lb.leaf(tip,L.dir(a0+s,t),R*(.8+.2*Math.cos(s*.55)),R*.32,i%2?verde:0x55803f,{bend:.3,fold:.08})
      }
    }
    // Folhas secas penduradas.
    for(let i=0;i<[2,1,3][variant];i++){
      const az=rng()*tau,p=top.clone().add(vec(Math.cos(az)*.2,-.1,Math.sin(az)*.2))
      lb.leaf(p,vec(Math.cos(az)*.35,-1,Math.sin(az)*.35),2.2,.7,0x8b6a43,{bend:.05,fold:.2})
    }
    if(growth>=.7)for(let c=0;c<[3,2,4][variant];c++){
      const az=c*tau/3+rng()*.6
      const ray=L.path(top.clone().add(vec(0,.15,0)),az,1.1,2,3,1.4,rng)
      lb.prism(ray,[.04,.03,.022,.015],3,0x7a5a3a,{cap:false})
      for(let f=0;f<6;f++){
        const p=L.at(ray,.4+.6*f/6).add(vec((rng()-.5)*.25,-.1-rng()*.15,(rng()-.5)*.25))
        lb.blob(p,.11,0x7a3b22,{rough:.1})
      }
    }
  },

  // Capim-barba-de-bode: touceira fina, verde-acinzentada nas chuvas e
  // cor de palha na seca, com panículas de aristas.
  capimBarbaDeBode(lb,rng,{variant,growth,season}){
    const height=[.6,.5,.72][variant]
    const s=seca(season)
    L.lowTussock(lb,rng,{count:[40,34,46][variant],height:height*.78,width:.02,spread:.5+.08*variant,
      color:s?0xcdb67c:0x8d9a62,dry:s?0xd8c690:0xb8b07a,dryShare:s?.6:.25})
    if(growth<.7)return
    for(let i=0;i<[6,5,8][variant];i++){
      const az=rng()*tau,top=vec(Math.cos(az)*height*.25,height*(.95+.2*rng()),Math.sin(az)*height*.25)
      lb.prism([vec(),top],[.006,.003],3,0xb8a76a,{cap:false})
      for(const k of [-.6,0,.6])lb.blade(top,L.dir(az+k,1.2),.09,.012,0xe0cc94,{droop:.4})
    }
  },

  // Capim-rabo-de-burro: touceira alta de folhas largas e colmos com a
  // "vassoura" branca no alto (fuso felpudo); na seca tudo vira palha.
  capimRaboDeBurro(lb,rng,{variant,growth,season}){
    const height=[1.4,1.2,1.6][variant]
    const s=seca(season)
    L.lowTussock(lb,rng,{count:[26,22,30][variant],height:height*.5,width:.035,spread:.6,
      color:s?0xc4b07a:0x6f8f55,dry:s?0xd2c08e:0xa8a46a,dryShare:s?.5:.15})
    const culms=[6,5,8][variant]
    for(let i=0;i<culms;i++){
      const az=i*2.39996+rng()*.6,d=L.dir(az,.05+.15*rng())
      const top=d.clone().multiplyScalar(height*(.85+.18*rng()))
      lb.prism([vec(),top],[.008,.004],3,s?0xc9b684:0x9a9a62,{cap:false})
      if(growth<.7)continue
      // Vassoura: fuso alongado e felpudo no terço de cima.
      const c=vec().lerp(top,.86)
      lb.blob(c,.05,s?0xe0d4b4:0xeee8d8,{squash:4.2,rough:.35,jitter:.08,dir:d})
      lb.blob(vec().lerp(top,.74),.035,s?0xc8ad78:0xb09a64,{squash:3,rough:.3,jitter:.08,dir:d})
    }
  },

  // Sempre-viva: roseta rente ao chão e escapos dourados com capítulos brancos.
  sempreViva(lb,rng,{variant,growth}){
    L.lowRosette(lb,rng,{count:10,length:.07,width:.025,rise:.25,color:0x6e8c58,rings:2,bend:.1})
    const height=[.36,.31,.4][variant],n=[24,18,30][variant]
    for(let i=0;i<n;i++){
      // Escapos em chafariz, mais deitados na borda.
      const az=rng()*tau,lean=.08+.5*Math.sqrt(rng()),l=height*(.78+.22*rng())
      const top=vec(Math.cos(az)*.01,0,Math.sin(az)*.01).addScaledVector(L.dir(az,lean),l)
      lb.prism([vec(Math.cos(az)*.01,0,Math.sin(az)*.01),top],[.0035,.0025],3,0xd2aa48,{cap:false,jitter:.05})
      if(growth>=.7)lb.blob(top,.014,0xf4efdc,{squash:.7,rough:.1,jitter:.05})
    }
  }
}
