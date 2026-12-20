import * as L from '../formas.js'
import {Vector3} from 'three'

// id -> (lb,rng,{variant,growth,season,profile})=>void. Ver src/brasil/LEIA-ME.md.
// Lavouras em low poly: mesmas silhuetas da forma realista, faces chapadas.
// 'winter' é a seca: soja, feijão e milho secam (amarelo/palha), algodão
// fica avermelhado e ralo, mandioca perde boa parte das folhas.

const tau=Math.PI*2
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const hdir=a=>vec(Math.cos(a),0,Math.sin(a))

// Fita: folha comprida ao longo de um caminho, largura por ponto, com a
// nervura levantada em V (lê de lado e de cima). `colors` pode ser lista.
function fita(lb,pts,widths,colors,az,jitter=.1,fold=.35){
  const side=vec(-Math.sin(az),0,Math.cos(az)),up=vec(0,1,0)
  const col=j=>Array.isArray(colors)?colors[j%colors.length]:colors
  const ring=(p,w)=>[p.clone().addScaledVector(side,-w),p.clone().addScaledVector(up,w*fold),p.clone().addScaledVector(side,w)]
  for(let j=1;j<pts.length;j++){
    const wa=widths[j-1]/2,wb=widths[j]/2,c=col(j)
    const [l0,m0,r0]=ring(pts[j-1],wa)
    if(wb<=1e-5){lb.tri(l0,m0,pts[j],c,jitter);lb.tri(m0,r0,pts[j],c,jitter);continue}
    const [l1,m1,r1]=ring(pts[j],wb)
    lb.quad(l0,m0,m1,l1,c,jitter);lb.quad(m0,r0,r1,m1,c,jitter)
  }
}

// Folha longa de gramínea que sobe e se arqueia para baixo.
function arco(lb,rng,base,az,length,width,color,{tilt=.45,bend=1.7,segments=4,fold=.35}={}){
  const pts=L.path(base,az,tilt,length,segments,bend,rng)
  fita(lb,pts,pts.map((_,j)=>j===segments?0:width*(j===0?.6:1-.25*j/segments)),color,az,.1,fold)
  return pts
}

// Colmo com nós: anéis escuros curtos entre entrenós claros.
function colmo(lb,pts,r0,r1,color,node,sides=4){
  const path=[],radii=[],colors=[]
  for(let j=0;j<pts.length;j++){
    const t=j/(pts.length-1),r=r0+(r1-r0)*t
    path.push(pts[j]);radii.push(r*1.12);colors.push(color)
    if(j<pts.length-1){
      path.push(pts[j].clone().lerp(pts[j+1],.12));radii.push(r);colors.push(node)
    }
  }
  lb.prism(path,radii,sides,colors,{cap:true,jitter:.05})
}

// Trifoliolada: três losangos na ponta de um pecíolo.
function trifolio(lb,node,az,{petiole,leaf,width,color,stem,lift=.7}){
  const d=hdir(az)
  const tip=node.clone().addScaledVector(d,petiole*Math.cos(lift)).add(vec(0,petiole*Math.sin(lift),0))
  lb.blade(node,tip.clone().sub(node),petiole,.012,stem,{droop:0})
  lb.leaf(tip,L.dir(az,1.45),leaf,width,color,{bend:.12})
  for(const s of [-1,1])lb.leaf(tip,L.dir(az+s*1.45,1.6),leaf*.82,width*.88,color,{bend:.12})
  return tip
}

// Folha palmada: lobos em losango num leque horizontal.
function palmada(lb,rng,node,az,{petiole,lift,lobes,length,width,spread,color,stem,droop=1.75}){
  const d=hdir(az)
  const tip=node.clone().addScaledVector(d,petiole*Math.cos(lift)).add(vec(0,petiole*Math.sin(lift),0))
  lb.blade(node,tip.clone().sub(node),petiole,Math.max(.008,petiole*.06),stem,{droop:0,jitter:.05})
  for(let i=0;i<lobes;i++){
    const u=lobes>1?i/(lobes-1)-.5:0
    lb.leaf(tip,L.dir(az+u*spread*2,droop+Math.abs(u)*.25),length*(1-Math.abs(u)*.7),width,color,{bend:.1})
  }
  return tip
}

// Vagem: fuso de 3 lados.
function vagem(lb,a,b,r,color){
  lb.prism([a,a.clone().lerp(b,.5),b],[r*.3,r,r*.2],3,color,{cap:true,jitter:.08})
}

const seca=s=>s==='winter',outono=s=>s==='autumn'

export const lowpoly={
  canaDeAcucar(lb,rng,{variant,season}){
    const culm=[0xb3a54e,0x86566a,0x9aa64c][variant],node=[0x7a6a38,0x5a3a48,0x6a7034][variant]
    const leaf=seca(season)?0x6f8f3e:0x4f8a37,young=0x7aac4c,straw=0xb59c6a
    const count=[7,6,8][variant],tall=[2.9,2.6,3.1][variant]
    for(let c=0;c<count;c++){
      const r=.05+.2*Math.sqrt(rng()),a=rng()*tau
      const base=vec(Math.cos(a)*r*1.4,0,Math.sin(a)*r*.7),az=a+(rng()-.5)*.6
      const len=tall*(.8+.24*rng())
      const pts=L.path(base,az,.04+.16*r/.25,len,5,.08)
      colmo(lb,pts,.034,.026,culm,node)
      const top=pts[pts.length-1]
      lb.leaf(top,L.dir(az,.15),.45,.06,young,{bend:.05})
      for(let i=0;i<6;i++){
        const t=.62+.36*i/6,p=L.at(pts,t),la=az+i*2.4+(rng()-.5)*.6
        arco(lb,rng,p,la,1.3+.45*rng(),.085,i%2?leaf:0x5a9440,{tilt:.25+.25*rng(),bend:2+.5*rng(),segments:3})
      }
      const palha=seca(season)?3:2
      for(let i=0;i<palha;i++){
        const p=L.at(pts,.25+.35*i/palha+.05*rng())
        lb.leaf(p,L.dir(az+i*2.2+rng(),2.6),.35+.15*rng(),.06,straw,{bend:.1})
      }
    }
  },

  soja(lb,rng,{variant,growth,season}){
    const dry=seca(season),turning=outono(season)
    const stem=dry?0x9a7f4e:0x678a3a
    const leaves=[dry?0xd3b443:turning?0xa7a83e:0x4c7d2e,dry?0xc7a03a:0x5a8a34]
    const pod=dry?0x9b7748:0x88994e
    const Ht=[.86,.74,.98][variant],nodes=7
    const main=L.path(vec(),rng()*tau,.04,Ht*.8,nodes,.08,rng)
    lb.prism(main,main.map((_,j)=>.011*(1-.6*j/nodes)),4,stem,{cap:true})
    const leafAt=(p,az,s,k)=>{
      if(dry&&rng()<.55)return
      trifolio(lb,p,az,{petiole:.12*s,leaf:.16*s,width:.12*s,color:leaves[k%2],stem,lift:.5+.5*rng()})
    }
    for(let i=1;i<=nodes;i++){
      const t=i/nodes,p=L.at(main,t),az=i*2.4+variant
      leafAt(p,az,.85+.35*Math.sin(Math.PI*(.25+.6*t)),i)
      if(growth>=.7&&i<nodes-1)for(let k=0;k<2+Math.floor(rng()*2);k++){
        const pa=az+Math.PI+(rng()-.5)*2,q=p.clone().add(vec(0,-.012*k,0))
        vagem(lb,q,q.clone().add(vec(Math.cos(pa)*.04,-.035,Math.sin(pa)*.04)),.009,pod)
      }
      if(i<=[4,3,5][variant]){
        const ba=az+Math.PI*.8
        const br=L.path(p,ba,.65+.25*rng(),Ht*(.55+.12*rng())*(1-.08*i),3,-.45,rng)
        lb.prism(br,[.008,.006,.005,.003],3,stem,{cap:true})
        for(let k=1;k<=3;k++){
          const q=L.at(br,k/3)
          leafAt(q,ba+k*2.4,.85,k+i);if(k<3)leafAt(q,ba+k*2.4+2.6,.7,k+i+1)
          if(growth>=.7&&k<3){
            const pa=ba+rng()*tau
            vagem(lb,q,q.clone().add(vec(Math.cos(pa)*.035,-.035,Math.sin(pa)*.035)),.009,pod)
          }
        }
      }
    }
  },

  milhoSafrinha(lb,rng,{variant,growth,season}){
    const dry=seca(season)
    const stalk=dry?0xbfa060:0x5f8f38,leaf=dry?0xc9ad68:0x3b7a2f,old=dry?0xb89a5e:0x9b9a4e
    const husk=dry?0xd8c080:0x8db04c,tassel=dry?0xc8a058:0xc2b45e
    const Ht=[1.95,1.78,2.1][variant],lean=hdir(rng()*tau)
    const at=t=>vec(lean.x*.05*t*t,Ht*t,lean.z*.05*t*t)
    const path=[0,.25,.5,.75,1].map(at)
    lb.prism(path,[.03,.026,.02,.015,.009],5,stalk,{cap:true})
    const az0=rng()*tau
    for(let i=0;i<12;i++){
      const t=.07+.86*i/12,p=at(t)
      const a=az0+(i%2)*Math.PI+.25*Math.sin(i*1.7)+(rng()-.5)*.3
      const len=(.62+.5*Math.sin(Math.PI*(.15+.8*t)))*(.95+.1*rng())
      arco(lb,rng,p,a,len,.13*(1-.3*t)+.025,i<2?old:i%3||dry?leaf:0x4a8a36,{tilt:.85-.5*t,bend:1.5+.4*rng(),segments:4,fold:.6})
    }
    if(growth>=.7){
      const p=at(.47),ea=az0+Math.PI*.5,d=hdir(ea)
      const axis=vec(d.x*.5,.86,d.z*.5).normalize(),s=p.clone().addScaledVector(d,.03)
      const pts=[0,.25,.6,.88,1].map(u=>s.clone().addScaledVector(axis,u*.25))
      lb.prism(pts,[.014,.03,.032,.022,.006],6,husk,{cap:true})
      const tip=pts[pts.length-1]
      lb.leaf(tip,L.dir(ea+.4,.6),.06,.025,husk,{bend:.2})
      lb.blade(tip,L.dir(ea,.9),.05,.02,0x9a5a30,{droop:.4})
    }
    const top=at(1)
    lb.prism([top,top.clone().add(vec(0,.3,0))],[.008,.002],3,tassel,{cap:false})
    for(let i=0;i<8;i++){
      const ba=i*2.39996+rng()*.3,base=top.clone().add(vec(0,.04+.1*i/8,0))
      lb.blade(base,L.dir(ba,1.25),.2+.06*rng(),.018,tassel,{droop:.6})
    }
    for(let i=0;i<5;i++){
      const ra=i*tau/5+rng()*.4,rd=hdir(ra)
      lb.prism([at(.05),vec(rd.x*.06,.03,rd.z*.06),vec(rd.x*.1,-.01,rd.z*.1)],[.008,.007,.006],3,stalk,{cap:false})
    }
  },

  feijao(lb,rng,{variant,growth,season}){
    const dry=seca(season)
    const stem=dry?0x9a8a52:0x5d8a34
    const leaves=dry?[0xc6b25e,0xb09a48]:[0x4c7e2e,0x5a8a36]
    const pod=dry?0xd9c690:0xb3c070,stripe=dry?0x7a4636:0x7a4a70,flower=0xf1e6f4
    const center=vec(0,.08,0)
    lb.prism([vec(),center,center.clone().add(vec(0,.23,0))],[.01,.008,.004],4,stem,{cap:false})
    // Folhas do centro, mais altas, fecham a moita.
    for(let k=0;k<3;k++){
      if(dry&&rng()<.45)continue
      trifolio(lb,center.clone().add(vec(0,.12+.05*k,0)),k*2.1+rng(),{petiole:.1,leaf:.11,width:.09,color:leaves[k%2],stem,lift:.9})
    }
    const arms=[7,6,8][variant]
    for(let i=0;i<arms;i++){
      const az=i*tau/arms+rng()*.5
      const br=L.path(center,az,.75+.4*rng(),.26+.12*rng(),3,-.35,rng)
      lb.prism(br,[.007,.006,.004,.003],3,stem,{cap:true})
      for(let k=1;k<=3;k++){
        const p=L.at(br,k/3),la=az+(k%2?.9:-.9)+(rng()-.5)*.4,s=.9+.25*rng()
        if(!(dry&&rng()<.45))trifolio(lb,p,la,{petiole:.07*s,leaf:.095*s,width:.08*s,color:leaves[(i+k)%2],stem})
        if(growth<.7||k===1)continue
        if(rng()<.8){
          // Vagem chata em faixas bege e roxas (rajada).
          const pa=az+(rng()-.5)*1.2
          const pts=L.path(p,pa,2.3,.1+.03*rng(),5,.6)
          fita(lb,pts,[.004,.013,.014,.014,.012,0],[pod,stripe],pa,.04)
        }
        if(!dry&&rng()<.4){
          const f=p.clone().add(vec(0,.02,0))
          lb.leaf(f,L.dir(la+2,1.2),.02,.018,flower,{bend:0})
          lb.leaf(f,L.dir(la-1,1.2),.018,.016,flower,{bend:0})
        }
      }
    }
  },

  amendoim(lb,rng,{variant,growth,season}){
    const dry=seca(season)
    const stem=dry?0x9a8450:0x6f8a3c,leaves=dry?[0xb0a450,0x9c9a48]:[0x3f7a2e,0x4b8a36]
    const flower=0xf7c21c
    const quad=(p,az,s,c)=>{
      const d=hdir(az)
      const tip=p.clone().addScaledVector(d,.045*s).add(vec(0,.04*s,0))
      lb.blade(p,tip.clone().sub(p),.06*s,.008,stem,{droop:0})
      const mid=tip.clone().addScaledVector(d,.025*s)
      for(const q of [tip,mid])for(const k of [-1,1])lb.leaf(q,L.dir(az+k*1.15,1.5),.056*s,.04*s,c,{bend:.05})
    }
    const branches=[6,5,8][variant],erect=[2,3,2][variant]
    const all=[]
    for(let i=0;i<branches;i++){
      const az=i*tau/branches+rng()*.4
      all.push({pts:L.path(vec(),az,1.2+.2*rng(),.28+.1*rng(),3,-.35,rng),az,lying:true})
    }
    for(let i=0;i<erect;i++){
      const az=rng()*tau
      all.push({pts:L.path(vec(),az,.25+.2*rng(),.2+.04*rng(),3,.1,rng),az,lying:false})
    }
    for(const [n,{pts,az,lying}] of all.entries()){
      lb.prism(pts,[.0045,.0038,.003,.002],3,stem,{cap:true})
      for(let k=1;k<=3;k++){
        const p=L.at(pts,k/3),la=az+(k%2?1:-1)+(rng()-.5)*.5
        quad(p,la,1+.25*rng(),leaves[(n+k)%2])
        if(growth<.7)continue
        if(!dry&&rng()<.55){
          const f=p.clone().add(vec(0,.012,0))
          lb.leaf(f,L.dir(la+Math.PI,1.1),.022,.022,flower,{bend:0,jitter:.05})
          lb.leaf(f,L.dir(la+Math.PI+.9,1.2),.018,.018,flower,{bend:0,jitter:.05})
        }
        // Ginóforo curto do nó baixo até o chão.
        if(lying&&p.y<.09&&rng()<.6)lb.prism([p,vec(p.x*1.03,-.01,p.z*1.03)],[.004,.002],3,0xa89870,{cap:false})
      }
    }
  },

  arrozIrrigado(lb,rng,{variant,growth,season}){
    const dry=seca(season),young=season==='spring'
    const stem=dry?0xc8aa58:0x7aa044,leaf=dry?0xc9b056:0x5a9636,leaf2=dry?0xb89c48:0x6aa040
    const head=young?0x9fb24c:0xdcae48,grain=young?0xb8c058:0xe6b84e
    const tillers=[14,12,17][variant],tall=[.74,.68,.8][variant]
    for(let i=0;i<tillers;i++){
      const az=rng()*tau,r=.035*Math.sqrt(rng())
      const base=vec(Math.cos(az)*r,0,Math.sin(az)*r)
      const L1=tall*(.85+.22*rng())
      const culm=L.path(base,az,.05+.22*rng(),L1,2,.08,rng)
      lb.prism(culm,[.006,.005,.004],3,stem,{cap:false})
      for(let k=0;k<3;k++){
        const p=L.at(culm,.08+.3*k),la=az+(k%2?Math.PI*.8:0)+(rng()-.5)*.8
        lb.blade(p,L.dir(la,.45+.15*rng()),.42+.12*rng()-k*.05,.022,k%2?leaf2:leaf,{droop:.35})
      }
      if(growth<.7)continue
      const top=culm[culm.length-1]
      const axis=L.path(top,az,.2+.2*rng(),.22,3,1.9+.5*rng(),rng)
      fita(lb,axis,[.018,.026,.02,0],head,az+Math.PI/2)
      for(let k=1;k<=3;k++){
        const p=L.at(axis,k/3.5),side=(k%2?1:-1)*.7
        lb.leaf(p,L.dir(az+side,2.4),.07,.03,grain,{bend:.1,jitter:.08})
      }
    }
  },

  algodao(lb,rng,{variant,growth,season}){
    const dry=seca(season),turning=outono(season),spring=season==='spring'
    const stem=dry?0x7a5a3a:0x6a6a3a
    const leaves=dry?[0x9a4e34,0x8a5a30]:turning?[0x6a7a30,0x8a5a34]:[0x44782d,0x52863a]
    const cotton=0xf7f5ef,bract=0x6a5a38,green=0x6f9a3e,petal=0xf3e9b5
    const Ht=[1.22,1.05,1.38][variant]
    const main=L.path(vec(),rng()*tau,.03,Ht*.92,4,.06,rng)
    lb.prism(main,main.map((_,j)=>.018*(1-.65*j/4)),5,stem,{cap:true})
    const leafAt=(p,az,s,c)=>{
      if(dry&&rng()<.5)return
      palmada(lb,rng,p,az,{petiole:.09*s,lift:.55,lobes:5,length:.15*s,width:.1*s,spread:.42,color:c,stem})
    }
    const boll=(p,open)=>{
      if(!open||spring){lb.blob(p.clone().add(vec(0,-.01,0)),.022,green,{squash:1.3,rough:.1});return}
      lb.blob(p,.04,cotton,{squash:.8,rough:.3,jitter:.05})
      for(let k=0;k<4;k++)lb.leaf(p.clone().add(vec(0,-.012,0)),L.dir(k*tau/4+.4,2),.035,.02,bract,{bend:0})
    }
    const branches=[9,7,10][variant]
    for(let i=0;i<branches;i++){
      const t=.2+.72*i/branches,p=L.at(main,t),az=i*2.39996+variant
      const br=L.path(p,az,1.05+.25*rng(),(1-t)*.5+.12,2,.15,rng)
      lb.prism(br,[.008,.006,.004],3,stem,{cap:true})
      for(let k=1;k<=2;k++){
        const q=L.at(br,k/2)
        leafAt(q,az+(k%2?1:-1)*.9,.9+.3*(1-t),leaves[(i+k)%2])
        if(growth<.7)continue
        if(k===2||rng()<.4)boll(q.clone().add(vec(0,.025,0)),variant===1?rng()<.5:rng()<.85)
        else if(spring||rng()<.25){
          const f=q.clone().add(vec(0,.03,0))
          for(let m=0;m<3;m++)lb.leaf(f,L.dir(az+m*2.1,.9),.035,.03,petal,{bend:0})
        }
      }
      if(i%2===0)leafAt(p,az+Math.PI,.9,leaves[i%2])
    }
    const top=main[main.length-1]
    for(let k=0;k<3;k++)leafAt(top,k*tau/3+rng(),.75,leaves[0])
  },

  mandioca(lb,rng,{variant,season}){
    const dry=seca(season)
    const bark=0x8f8270,node=0x6a5e50,tender=0x7f8a52,petiole=0xa8423a
    const leaves=dry?[0x9a9446,0x7a8a40]:[0x3a6a30,0x467838]
    const stems=[2,1,3][variant],fork=[1.2,1.35,1.1][variant]
    const crown=(tip,az,n)=>{
      for(let k=0;k<n;k++){
        if(dry&&rng()<.6)continue
        const la=az+k*2.39996+rng()*.4,s=.85+.3*rng()
        palmada(lb,rng,tip.clone().add(vec(0,-.04*k/n,0)),la,{petiole:.24*s,lift:.45+.5*rng(),lobes:k%2?7:5,
          length:.26*s,width:.075*s,spread:.62,color:leaves[k%2],stem:petiole,droop:1.85})
      }
    }
    for(let s=0;s<stems;s++){
      const az=rng()*tau,base=vec(Math.cos(az)*.04*s,0,Math.sin(az)*.04*s)
      const pts=L.path(base,az,.06+.12*s,fork*(s?.85+.15*rng():1),6,.05,rng)
      colmo(lb,pts,.03,.022,bark,node,5)
      const top=pts[pts.length-1],forks=[3,2,3][variant]
      for(let f=0;f<forks;f++){
        const fa=az+f*tau/forks+rng()*.5
        const br=L.path(top,fa,.35+.2*rng(),.5+.2*rng(),2,-.1,rng)
        lb.prism(br,[.018,.014,.01],4,f===0?bark:tender,{cap:true})
        crown(br[br.length-1],fa,8)
        crown(L.at(br,.6),fa+1,2)
      }
    }
  },

  // Abóbora: ramas no chão, folhas largas em pecíolos altos, flores amarelas
  // e abóboras deitadas. Na seca a rama seca (palha, poucas folhas secas) e
  // ficam as abóboras maduras no chão.
  abobora(lb,rng,{variant,growth,season}){
    const dry=seca(season)
    const vine=dry?0xa89a5a:0x6a8f3a,pet=dry?0xa09454:0x5f8a36
    const leaves=dry?[0xb0a058,0x9a8a4a]:[0x4a7a32,0x568a3a],spot=0x8fae78
    const skin=[0xd6a25a,0xc8782c,0xdcb070][variant]
    const runners=[4,3,5][variant],reach=[1.7,1.5,1.9][variant]
    const nodes=[]
    for(let i=0;i<runners;i++){
      const az=i*tau/runners+rng()*.6,pts=[]
      for(let j=0;j<=4;j++){
        const t=j/4,a=az+Math.sin(t*5+i)*.25
        pts.push(vec(Math.cos(a)*reach*t,.02,Math.sin(a)*reach*t))
      }
      lb.prism(pts,pts.map((_,j)=>.014*(1-.4*j/4)),3,vine,{cap:false})
      for(let j=1;j<=5;j++)nodes.push({p:L.at(pts,j/5.4),az,t:j/5})
    }
    for(const [k,{p,az,t}] of nodes.entries()){
      if(dry&&rng()<.7)continue
      const la=az+(k%2?1.1:-1.1)+(rng()-.5)*.5
      const ph=(.28+.14*rng())*(1-.35*t)+.06
      const top=p.clone().add(vec(Math.cos(la)*ph*.35,ph*(dry?.5:1),Math.sin(la)*ph*.35))
      lb.prism([p,top],[.007,.005],3,pet,{cap:false})
      // Lâmina de cinco lobos rasos: três losangos largos em leque.
      const len=(.17+.05*rng())*(1-.25*t)
      for(const u of [-.75,0,.75])lb.leaf(top,hdir(la+u).add(vec(0,-.08,0)).normalize(),len,len*.95,
        !dry&&u===0&&k%3===0?spot:leaves[(k+(u>0))%2],{bend:.08,fold:.1})
      if(!dry&&growth>=.7&&k%4===2){
        const f=p.clone().add(vec(0,.09,0))
        lb.prism([p,f],[.005,.004],3,pet,{cap:false})
        lb.cone(f.clone().add(vec(0,.06,0)),f,.04,5,0xf2b21c,{cap:false,jitter:.06})
      }
    }
    if(growth<.7)return
    const nf=[2,3,2][variant]
    for(let i=0;i<nf;i++){
      const a=i*2.3+rng(),r0=reach*(.35+.3*rng()),d=hdir(rng()*tau)
      const c=vec(Math.cos(a)*r0,0,Math.sin(a)*r0)
      if(variant===1){
        // Redonda e gomada.
        lb.blob(c.clone().add(vec(0,.12,0)),.15,skin,{squash:.75,stretch:1.05,detail:1,rough:.12,jitter:.08})
      }else{
        // De pescoço: bulbo largo e pescoço mais fino.
        const len=.36,pts=[0,.25,.5,.75,1].map(t=>c.clone().add(vec(d.x*(t-.5)*len,.1-.03*t,d.z*(t-.5)*len)))
        lb.prism(pts,[.04,.11,.09,.065,.03],8,skin,{cap:true,bottom:true,jitter:.06})
      }
      lb.prism([c.clone().addScaledVector(d,variant===1?.14:.2).add(vec(0,.1,0)),c.clone().addScaledVector(d,variant===1?.18:.24).add(vec(0,.13,0))],
        [.012,.008],4,0x8a8a50,{cap:true})
    }
  }
}
