import * as L from '../formas.js'
import {Vector3} from 'three'

// id -> (lb,rng,{variant,growth,season,profile})=>void. Ver src/brasil/LEIA-ME.md.
// Na seca ('winter') os capins viram palha; o cupinzeiro não muda.

const tau=Math.PI*2
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const off=(p,az,r,dy=0)=>p.clone().add(vec(Math.cos(az)*r,dy,Math.sin(az)*r))

// Mistura de verde e palha conforme a estação.
function grassColors(season,green,straw){
  if(season==='winter')return {color:straw,dry:green,dryShare:.25}
  if(season==='autumn')return {color:green,dry:straw,dryShare:.45}
  return {color:green,dry:straw,dryShare:season==='spring'?.05:.15}
}

// Lâminas de touceira com arco: sobem e caem na ponta (lb.blade só cai no
// fim; aqui a folha longa ganha dois segmentos).
function archedBlades(lb,rng,{count,length,width,color,dry=null,dryShare=0,center=vec(),lean=[.2,.8],droop=.5}){
  for(let i=0;i<count;i++){
    const az=i*2.39996+rng()*.6,tilt=lean[0]+(lean[1]-lean[0])*rng()
    const l=length*(.65+.45*rng()),c=dry&&rng()<dryShare?dry:color
    const p=off(center,az,.03*rng())
    const mid=p.clone().addScaledVector(L.dir(az,tilt),l*.55)
    lb.blade(p,L.dir(az,tilt),l*.55,width,c,{droop:0})
    lb.blade(mid,L.dir(az,Math.min(2.4,tilt+.5+droop*rng())),l*.5,width*.75,c,{droop:.2})
  }
}

// Colmo fino (prisma de 3 lados) do pé até `top`.
function culm(lb,base,top,radius,color){
  lb.prism([base,top],[radius,radius*.6],3,color,{cap:false,jitter:.05})
}

export const lowpoly={
  braquiaria(lb,rng,{variant,growth,season}){
    const height=[.66,.55,.76][variant]
    const g=grassColors(season,0x5c9a3e,0xcbb66e)
    archedBlades(lb,rng,{count:[26,30,22][variant],length:height*.85,width:.075,...g,lean:[.15,.75],droop:.6})
    if(growth<.7)return
    const head=season==='winter'?0xb39a5e:0x7d7a46
    const culms=[5,4,6][variant]
    for(let i=0;i<culms;i++){
      const az=i*tau/culms+rng()*.6,len=height*(1.0+.2*rng())
      const base=off(vec(),az,.03),top=base.clone().addScaledVector(L.dir(az,.15+.2*rng()),len)
      culm(lb,base,top,.008,g.color===0xcbb66e?0xc8ae6a:0x6c8f44)
      lb.leaf(base.clone().lerp(top,.3),L.dir(az+1.3,1.0),len*.32,.06,g.color,{bend:.35})
      // Racemos laterais: losangos estreitos quase horizontais.
      const racemes=[4,3,5][variant]-(i%2)
      for(let r=0;r<racemes;r++){
        const p=base.clone().lerp(top,1-.2*r/racemes),ra=az+r*2.1
        lb.leaf(p,L.dir(ra,1.9),.09+.03*rng(),.025,head,{bend:.15,up:vec(0,1,0)})
      }
    }
  },
  capimColoniao(lb,rng,{variant,growth,season}){
    const height=[1.75,1.5,2.0][variant]
    const g=grassColors(season,0x4c8a3c,0xc6aa62)
    archedBlades(lb,rng,{count:[40,34,46][variant],length:height*.8,width:.08,...g,lean:[.05,.55],droop:.9})
    if(growth<.7)return
    const head=season==='winter'?0xb38c74:0x8a5f86
    const culms=[6,4,7][variant]
    for(let i=0;i<culms;i++){
      const az=i*tau/culms+rng()*.5,len=height*(.82+.18*rng())
      const base=off(vec(),az,.05*rng()),top=base.clone().addScaledVector(L.dir(az,.08+.18*rng()),len)
      culm(lb,base,top,.012,0x6b8a3e)
      lb.leaf(base.clone().lerp(top,.35),L.dir(az+2.6,1.2),len*.3,.04,g.color,{bend:.3})
      // Panícula aberta em pirâmide: ramos em verticilo, mais longos embaixo.
      for(let w=0;w<4;w++){
        const p=base.clone().lerp(top,.72+.26*w/4),blen=.3*(1-w/4)+.06
        for(let k=0;k<(w<2?3:2);k++){
          const ra=az+k*tau/3+w*.9
          lb.leaf(p,L.dir(ra,1.05+.3*rng()-w*.1),blen,.03,head,{bend:.25,fold:.05})
        }
      }
    }
  },
  // Domo/cone de terra com perfil irregular: anéis com raio por vértice.
  cupinzeiro(lb,rng,{variant}){
    const height=[.95,.7,1.15][variant],radius=[.5,.6,.45][variant],k=[1.6,2.4,1.4][variant]
    const ph=[rng()*tau,rng()*tau,rng()*tau],sides=10,rings=8
    const prof=t=>Math.max(.05,Math.pow(Math.max(0,1-Math.pow(t,k)),1/k*1.1))
    const shape=(t,a)=>radius*prof(t)*(1+(.13*Math.sin(3*a+ph[0])+.08*Math.sin(5*a+ph[1]+t*3))*(1-.5*t))
    const lean=(rng()-.5)*.08
    const pts=[]
    for(let j=0;j<=rings;j++){
      const t=j/rings,row=[]
      for(let i=0;i<sides;i++){
        const a=i*tau/sides+j*.3,r=shape(t,a)
        row.push(vec(lean*t*height+Math.cos(a)*r,t*height,lean*.5*t*height+Math.sin(a)*r))
      }
      pts.push(row)
    }
    const col=j=>j<3?0x9c4f36:j<6?0xa4553a:0xad6044
    for(let j=1;j<=rings;j++)for(let i=0;i<sides;i++){
      const a=pts[j-1][i],b=pts[j-1][(i+1)%sides],c=pts[j][(i+1)%sides],d=pts[j][i]
      lb.tri(a,b,c,col(j),.12);lb.tri(a,c,d,col(j),.12)
    }
    const apex=vec(lean*height,height*1.01,lean*.5*height)
    for(let i=0;i<sides;i++)lb.tri(pts[rings][i],pts[rings][(i+1)%sides],apex,0xb06646,.1)
    // Bossas laterais: domos menores colados no principal.
    for(let i=0;i<[2,1,3][variant];i++){
      const a=ph[1]+i*2.1,t=.1+.25*rng(),r0=shape(t,a)*.95
      const rr=radius*(.42+.12*rng()),th=Math.min(height*(t+.3+.2*rng()),rr*(1.3+.5*rng()))
      lb.blob(vec(Math.cos(a)*r0,0,Math.sin(a)*r0),rr,i%2?0x8c4a33:0xa4553a,{squash:th/rr,rough:.2,jitter:.12})
    }
  },
  campoNativo(lb,rng,{variant,growth,season}){
    const height=[.18,.22,.2][variant]
    const greens=[0x7f9a6a,0x8fa478,0x6f8c66]
    const straw=0xc4b27c
    const tufts=[7,5,6][variant]
    for(let k=0;k<tufts;k++){
      const az=k*2.39996,center=k?off(vec(),az,.06+.1*rng()):vec()
      const g=grassColors(season,greens[(k+variant)%3],straw)
      L.lowTussock(lb,rng,{count:12,height:height*(.6+.4*rng()),width:variant===1?.012:.016,spread:.95,center,...g})
    }
    if(growth<.7)return
    const head=season==='winter'?0xa89268:0x6d6a52
    for(let i=0;i<[3,4,4][variant];i++){
      const az=rng()*tau,base=off(vec(),az,.04*rng())
      const top=base.clone().addScaledVector(L.dir(az,.1+.2*rng()),height*(1.15+.35*rng()))
      culm(lb,base,top,.004,0x8a9a6c)
      if(variant===0)for(const s of [-.4,.4])lb.leaf(top,L.dir(az+s,.7),.05,.015,head,{bend:.1})
      else if(variant===1)lb.leaf(top,vec(0,1,0),.06,.016,0xc8c4ae,{up:vec(1,0,0)})
      else lb.leaf(top.clone().addScaledVector(L.dir(az,0),-.03),L.dir(az,.4),.05,.02,head,{bend:.2})
    }
  },
  macega(lb,rng,{variant,growth,season}){
    const height=[1.5,1.25,1.75][variant]
    const g=grassColors(season,0x6f8a5a,0xbfae84)
    archedBlades(lb,rng,{count:[24,20,28][variant],length:height*.6,width:.028,...g,lean:[.15,.75],droop:.7})
    if(growth<.7)return
    const culms=[6,4,7][variant]
    for(let i=0;i<culms;i++){
      const az=i*tau/culms+rng()*.6,len=height*(.78+.2*rng())
      const base=off(vec(),az,.05*rng()),top=base.clone().addScaledVector(L.dir(az,.06+.16*rng()),len)
      culm(lb,base,top,.008,0x8a8a5e)
      // Pluma prateada em fuso.
      const c=base.clone().lerp(top,.88)
      lb.blob(c,.026,season==='winter'?0xd2c6a8:0xe2ded2,{squash:6.5,rough:.25,jitter:.08,
        dir:top.clone().sub(base).normalize()})
    }
  },
  capimCaninha(lb,rng,{variant,growth,season}){
    const height=[.9,.75,1.05][variant]
    const g=grassColors(season,0x6f8c63,0xb9a27a)
    archedBlades(lb,rng,{count:[22,18,26][variant],length:height*.62,width:.022,...g,lean:[.08,.55],droop:.45})
    // Colmos avermelhados acima das folhas (seguram a altura também jovem).
    const culms=[8,6,10][variant],stem=season==='winter'?0xa8805a:0x8c5a46
    const raceme=season==='winter'?0xb09068:0x7a4a42
    for(let i=0;i<culms;i++){
      const az=i*2.39996+rng()*.5,len=height*(.82+.2*rng())
      const base=off(vec(),az,.04*rng()),d=L.dir(az,.05+.2*rng())
      const top=base.clone().addScaledVector(d,len)
      culm(lb,base,top,.006,stem)
      if(growth<.7)continue
      // Racemos digitados: 2 a 4 dedos finos abrindo do topo.
      const fingers=2+((i+variant)%3)
      for(let k=0;k<fingers;k++){
        const a=az+(k-(fingers-1)/2)*.55
        lb.blade(top,L.dir(a,.45),.07+.03*rng(),.012,raceme,{droop:.15,jitter:.08})
      }
    }
  },
  butia(lb,rng,{variant,growth,season}){
    const height=[2.5,1.9,3.1][variant],radius=[.32,.36,.3][variant],lean=[.05,.02,.1][variant]
    const pts=L.lowTrunk(lb,rng,{height,radius,top:radius*1.05,sides:7,segments:5,lean,color:0x6e6252,wobble:.015})
    // Botas (bases das folhas velhas) em espiral, cobrindo o estipe.
    for(let i=0;i<46;i++){
      const t=.08+.9*i/46,p=L.at(pts,t),a=i*2.39996
      const q=off(p,a,radius*.8)
      lb.cone(q,off(q,a,.1,.2),.08,3,i%3?0x7d6e58:0x655746,{jitter:.12})
    }
    const top=pts[pts.length-1]
    lb.blob(top.clone().add(vec(0,.05,0)),radius*1.1,0x7d7a5c,{squash:.7,rough:.2})
    const n=[20,17,22][variant]
    for(let i=0;i<n;i++){
      const az=i*2.39996+rng()*.3,u=i/n
      L.lowFrond(lb,rng,top,az,{length:(2.3+.4*rng())*(.85+.15*variant/2),tilt:.08+.95*u+rng()*.15,droop:1.5+.5*rng(),
        pairs:9,leaflet:.5,width:.075,color:u<.5?0x86a39c:0x7d9890,rachis:0x9aa58c})
    }
    if(growth<.7||season==='spring')return
    // Cachos de coquinho pendentes.
    const fruit=season==='winter'?0xe8902a:0xf0a52c
    for(let k=0;k<[3,2,3][variant];k++){
      const a=rng()*tau+k*2.1,p=top.clone().add(vec(0,-.12,0))
      const ped=L.path(p,a,1.0,.7,3,1.2,rng)
      lb.prism(ped,ped.map(()=>.02),3,0xb08a4a,{cap:false})
      for(let f=0;f<10;f++){
        const c=L.at(ped,.35+.65*rng())
        lb.blob(off(c,rng()*tau,.04+.05*rng(),-.03-.08*rng()),.03,fruit,{rough:.1,jitter:.1})
      }
    }
  },
  marcela(lb,rng,{variant,growth,season}){
    const height=[.62,.5,.72][variant]
    const stemC=0xa6aa96,leafC=season==='winter'?0xb0a882:0x9fa892
    const flower=season==='winter'?0xc9a64a:season==='spring'?0xc7c48a:0xe6c23a
    const stems=[10,8,12][variant]
    for(let i=0;i<stems;i++){
      const az=i*2.39996+rng()*.4,tilt=.08+.28*(i/stems)+.08*rng()
      const len=height*(.82+.2*rng())*.88
      const base=off(vec(),az,.03*rng())
      const pts=L.path(base,az,tilt,len,2,-.1,rng)
      lb.prism(pts,[.007,.005,.004],3,stemC,{cap:false,jitter:.05})
      // Folhas lineares miúdas e acinzentadas, em tufos ao longo da haste.
      for(let k=0;k<6;k++){
        const p=L.at(pts,.2+.13*k),a=az+k*2.2
        lb.leaf(p,L.dir(a,.75),.07,.016,leafC,{bend:.15})
      }
      const top=pts[pts.length-1]
      // Corimbo: três pedicelos curtos com bolinhas amarelas miúdas.
      for(let k=0;k<3;k++){
        const a=az+k*tau/3+rng()*.5,tip=off(top,a,.035,.035)
        lb.prism([top,tip],[.004,.003],3,stemC,{cap:false,jitter:.05})
        if(growth>=.7)lb.blob(tip,.017,flower,{squash:.8,rough:.3,jitter:.15})
      }
    }
  },
  corticeira(lb,rng,{variant,growth,season}){
    const height=[6.2,5.4,7.0][variant],tH=height*[.3,.22,.34][variant],lean=[.22,.35,.12][variant]
    const bark=0x75664f
    const trunk=L.lowTrunk(lb,rng,{height:tH,radius:.26,top:.17,sides:6,segments:4,lean,color:bark,wobble:.12,flare:.4})
    const dry=season==='winter'
    const leafC=dry?0x8d8a45:0x4f7f3d,leafC2=dry?0x9c8a4a:0x5d8c45
    const flowers=!dry&&growth>=.7&&season!=='autumn'
    const limbs=[5,4,6][variant]
    for(let i=0;i<limbs;i++){
      const az=i*tau/limbs+rng()*.7,tilt=.55+.45*rng(),len=(height-tH)*(.55+.2*rng())
      const base=L.at(trunk,.85+.15*rng())
      const limb=L.path(base,az,tilt,len,3,-.35+.3*rng(),rng)
      lb.prism(limb,[.12,.09,.06,.035],5,bark,{cap:true})
      const tips=[{p:limb[limb.length-1],az}]
      for(let k=0;k<2;k++){
        const s=L.at(limb,.45+.25*k),a=az+(k?.9:-.9)
        const sub=L.lowBranch(lb,rng,s,a,.7+.4*rng(),len*(.42+.15*rng()),.045,bark,-.2+.4*rng())
        tips.push({p:sub[sub.length-1],az:a})
      }
      for(const [k,t] of tips.entries()){
        // Folhagem em tufos irregulares; na seca, ralos e amarelados.
        const r=(dry?.35:.55)*(.8+.4*rng())
        lb.blob(t.p.clone().add(vec(0,.05,0)),r,k%2?leafC2:leafC,{squash:.6,rough:.35,jitter:.12})
        if(flowers&&(k===0||rng()<.5)){
          // Racemo vermelho-coral acima da folhagem.
          const c=t.p.clone().add(vec(0,r*.55,0))
          lb.cone(c,c.clone().addScaledVector(L.dir(t.az,.35),.42),.09,5,0xe0352b,{jitter:.12})
          lb.blob(c.clone().addScaledVector(L.dir(t.az+2,.6),.15),.08,0xe84a32,{rough:.2})
          lb.blob(c.clone().addScaledVector(L.dir(t.az-1.5,.9),.25).add(vec(0,-.1,0)),.07,0xd8302a,{rough:.2})
        }
      }
    }
  }
}
