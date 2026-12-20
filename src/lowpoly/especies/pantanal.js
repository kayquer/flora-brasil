import * as L from '../formas.js'
import {Vector3} from 'three'

// id -> (lb,rng,{variant,growth,season,profile})=>void. Ver src/brasil/LEIA-ME.md.
// Pantanal: aguapé, camalote, carandá, acuri, piúva e taboa. Na seca ('winter') o
// capim amarela, a taboa seca as pontas e a piúva perde a folha e floresce.
const tau=Math.PI*2
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)

// Folha redonda em hexágono levemente em concha, voltada para `normal`.
function roundLeaf(lb,center,normal,radius,color,sides=6){
  const n=normal.clone().normalize()
  const [x,y]=lb.frame(n)
  const ring=Array.from({length:sides},(_,i)=>{
    const a=i*tau/sides
    return center.clone().addScaledVector(x,Math.cos(a)*radius).addScaledVector(y,Math.sin(a)*radius*.9).addScaledVector(n,radius*.18)
  })
  const c=center.clone().addScaledVector(n,-radius*.05)
  for(let i=0;i<sides;i++)lb.tri(c,ring[i],ring[(i+1)%sides],color,.1)
}

// Pecíolo inflado (bulbo) + lâmina redonda. round=false: aguapé-de-baraço.
function aguapeLeaf(lb,rng,base,az,{size,bulb=1,color,stalk,round=true,sides=4,cheap=false}){
  const pts=L.path(base,az,1.25,size*1.25,cheap?2:3,-1.1,rng)
  const r=size*.04
  lb.prism(pts,cheap?[r,r+size*.1*bulb,r*.8]:[r,r+size*.12*bulb,r+size*.05*bulb,r*.8],sides,stalk,{cap:false})
  const tip=pts[pts.length-1]
  if(round){
    const out=vec(Math.cos(az),0,Math.sin(az))
    roundLeaf(lb,tip.clone().add(vec(out.x*size*.25,size*.3,out.z*size*.25)),out.clone().multiplyScalar(.9).add(vec(0,.55,0)),size*.33,color)
  }else lb.leaf(tip,L.dir(az,.6),size*.8,size*.35,color,{bend:.1})
  return tip
}

function aguapeSpike(lb,rng,base,{height,flowers,lilac,spot,stalk}){
  const az=rng()*tau
  const top=base.clone().add(vec(Math.cos(az)*height*.05,height,Math.sin(az)*height*.05))
  lb.prism([base.clone(),top],[.01,.006],3,stalk,{cap:false})
  for(let i=0;i<flowers;i++){
    const t=i/Math.max(1,flowers-1),a=i*2.39996+az
    const c=base.clone().lerp(top,.75+.25*t).add(vec(Math.cos(a)*.03,0,Math.sin(a)*.03))
    const n=vec(Math.cos(a)*.8,.6,Math.sin(a)*.8)
    roundLeaf(lb,c,n,.035,lilac,5)
    lb.tri(c.clone().addScaledVector(n,.012),c.clone().addScaledVector(n,.012).add(vec(0,.022,0)),
      c.clone().addScaledVector(n,.012).add(vec(Math.sin(a)*.012,.01,-Math.cos(a)*.012)),spot,0)
  }
}

// Leque no plano do pecíolo (L.lowFan deita os segmentos na horizontal).
function fanLeaf(lb,rng,base,az,tilt,{length,petiole=.55,radius=.62,segments=7,color,stalk}){
  const pts=L.path(base,az,tilt,length*petiole,2,.1,rng)
  lb.prism(pts,pts.map(()=>.018*length),3,stalk,{cap:false})
  const tip=pts[pts.length-1],d=tip.clone().sub(pts[pts.length-2]).normalize()
  const side=vec(-d.z,0,d.x)
  if(side.lengthSq()<1e-6)side.set(1,0,0)
  side.normalize()
  const up=vec().crossVectors(side,d).normalize()
  for(let i=0;i<segments;i++){
    const th=(i/(segments-1)-.5)*2.6
    const v=d.clone().multiplyScalar(Math.cos(th)).addScaledVector(side,Math.sin(th)).add(vec(0,-.15*Math.abs(Math.sin(th))-.06,0))
    lb.leaf(tip,v,radius*length,radius*length*.3,color,{up,bend:.08,fold:.1})
  }
}

export const lowpoly={
  aguape(lb,rng,{variant,growth,season}){
    const dry=season==='winter'
    const color=dry?0x6f9a3e:0x3f9a3e,stalk=dry?0x8aa04a:0x5aa44a
    const size=[.24,.2,.27][variant],n=[8,7,10][variant]
    for(let i=0;i<n;i++){
      const inner=i>=n-3
      aguapeLeaf(lb,rng,vec(),i*2.39996+variant*.7+rng()*.3,{size:size*(inner?.75:1)*(.85+.3*rng()),bulb:inner?.6:1,color,stalk})
    }
    if(variant>0){
      const az=1.3+variant,far=vec(Math.cos(az)*size*2.4,0,Math.sin(az)*size*2.4)
      lb.prism([vec(),far],[.008,.006],3,stalk,{cap:false})
      for(let i=0;i<4;i++)aguapeLeaf(lb,rng,far,az+i*1.7,{size:size*.55,bulb:1.1,color,stalk})
    }
    if(growth>=.7&&!dry){
      const spikes=[1,1,2][variant]
      for(let s=0;s<spikes;s++)aguapeSpike(lb,rng,vec(),{height:[.4,.34,.44][variant]*(s?.85:1),flowers:[8,6,9][variant],
        lilac:0xb294e0,spot:0xf2c51a,stalk})
    }
  },

  camalote(lb,rng,{variant,growth,season}){
    const dry=season==='winter'
    const R=[.95,.75,1.1][variant],stretch=[1.25,1,1.4][variant]
    const lobe=a=>R*(.82+.12*Math.sin(a*3+variant)+.08*Math.cos(a*5+variant*2))
    const at=(a,r)=>vec(Math.cos(a)*r*stretch,0,Math.sin(a)*r)
    // Tapete de matéria morta: leque baixo e abaulado.
    const sides=12,c=vec(0,.12,0)
    const ring=Array.from({length:sides},(_,i)=>{const a=i*tau/sides;return at(a,lobe(a)).add(vec(0,.015+.02*rng(),0))})
    for(let i=0;i<sides;i++)lb.tri(c,ring[(i+1)%sides],ring[i],0x5b5232,.15)
    for(let i=0;i<sides;i++){
      const a=ring[i],b=ring[(i+1)%sides]
      lb.quad(a,b,b.clone().add(vec(0,-.04,0)),a.clone().add(vec(0,-.04,0)),0x4a4228,.1)
    }
    // Estolões por cima.
    for(let i=0;i<6;i++){
      const a=rng()*tau,a2=a+Math.PI+(rng()-.5)*1.6
      const p=at(a,lobe(a)*(.5+.5*rng())).add(vec(0,.05,0)),q=at(a2,lobe(a2)*(.4+.5*rng())).add(vec(0,.05,0))
      lb.prism([p,p.clone().lerp(q,.5).add(vec(0,.05,0)),q],[.014,.016,.012],3,0x6f8a45,{cap:false})
    }
    const tufts=[7,6,8][variant]
    for(let i=0;i<tufts;i++){
      const a=i*tau/tufts+rng()*.6,center=at(a,lobe(a)*(.25+.45*rng())).add(vec(0,.05,0))
      L.lowTussock(lb,rng,{count:9,height:.34+.16*rng(),width:.035,spread:.7,center,color:dry?0xa89a50:0x5f9a3c,
        dry:0xb8a860,dryShare:dry?.6:.15,heads:growth>=.7?1:0,headColor:0xb8a46a})
    }
    const rosettes=[12,10,13][variant]
    for(let i=0;i<rosettes;i++){
      const a=i*2.39996+variant,center=at(a,lobe(a)*(.1+.75*Math.sqrt(rng()))).add(vec(0,.05,0))
      const azurea=i%2===1
      for(let k=0;k<4;k++)aguapeLeaf(lb,rng,center,k*tau/4+rng(),{size:azurea?.2:.17,bulb:azurea?.15:.9,
        color:dry?0x6f9a3e:0x3f9640,stalk:0x6f9a45,round:!azurea,sides:3,cheap:true})
      if(azurea&&i<8&&growth>=.7&&!dry)aguapeSpike(lb,rng,center,{height:.38+.08*rng(),flowers:5,lilac:0x8a7ad8,spot:0xf2c51a,stalk:0x6f9a45})
    }
  },

  caranda(lb,rng,{variant,growth}){
    const height=[12,10,13.5][variant]
    const pts=L.lowTrunk(lb,rng,{height,radius:.17,top:.14,sides:6,segments:5,lean:[.012,.03,.02][variant],color:0x8a8274,wobble:.012})
    const crown=pts[pts.length-1],n=[22,19,24][variant],len=[2.3,2.1,2.5][variant]
    // Copa em globo: leques eretos em cima, pendentes embaixo, secos no fundo.
    for(let i=0;i<n;i++){
      const u=i/n
      fanLeaf(lb,rng,crown,i*2.39996+rng()*.3,.15+2*u+(rng()-.5)*.2,{length:len*(.85+.25*rng()),
        color:u>.9?0x9a8a66:0x7fa093,stalk:0x7f8a66})
    }
    const reach=[.5,.62,.42][variant]
    // Bases de pecíolo em espiral na metade de baixo: o estipe áspero.
    for(let j=0;j<10;j++){
      const t=.04+reach*j/10,p=L.at(pts,t)
      for(let k=0;k<3;k++){
        const az=j*.9+k*tau/3,d=vec(Math.cos(az),0,Math.sin(az))
        const s=p.clone().addScaledVector(d,.12)
        lb.cone(s,s.clone().addScaledVector(d,.16).add(vec(0,.12,0)),.045,3,0x6e6050)
      }
    }
    if(growth>=.7){
      for(let i=0;i<1+variant;i++){
        const az=rng()*tau,inf=L.path(crown,az,.9,1.5,3,.6,rng)
        lb.prism(inf,[.025,.02,.015,.008],3,0x8f8a5a,{cap:false})
      }
    }
  },

  // Acuri: estipe grosso com bainhas velhas em espiral, folhas pinadas enormes
  // quase eretas e cachos de cocos marrom-alaranjados.
  acuri(lb,rng,{variant,growth,season}){
    const H=[8,7,9][variant],stipe=H*[.5,.42,.56][variant]
    const pts=L.lowTrunk(lb,rng,{height:stipe,radius:.3,top:.27,sides:7,segments:3,lean:[.015,.03,.02][variant],color:0x6e6252,wobble:.012})
    for(let j=0;j<8;j++){
      const t=.08+.9*j/8,p=L.at(pts,t)
      for(let k=0;k<4;k++){
        const az=j*.75+k*tau/4,d=vec(Math.cos(az),0,Math.sin(az))
        const s=p.clone().addScaledVector(d,.22)
        lb.cone(s,s.clone().addScaledVector(d,.22).add(vec(0,.28,0)),.08,3,0x7a6a50)
      }
    }
    const top=pts[pts.length-1],n=[13,11,14][variant]
    const leaf=season==='winter'?0x667c3a:0x557a36
    for(let i=0;i<n;i++){
      const u=i/n,old=u>.9
      L.lowFrond(lb,rng,top,i*2.39996+rng()*.3,{length:H*.62*(.85+.25*rng()),tilt:.12+u+rng()*.12,droop:.55+.4*u,
        pairs:7,leaflet:.9,width:.1,color:old?0x9a8a62:leaf,rachis:old?0x9a8a62:0x8a8a52})
    }
    if(growth<.7)return
    for(let c=0;c<[2,1,3][variant];c++){
      const az=rng()*tau+c*2.2,d=vec(Math.cos(az),0,Math.sin(az))
      const s=top.clone().add(vec(d.x*.3,-.15-.2*c,d.z*.3)),e=s.clone().add(vec(d.x*.45,-.4,d.z*.45))
      lb.prism([s,e],[.05,.035],4,0x8a7a4a,{cap:false})
      for(let k=0;k<9;k++){
        const a=k*2.39996
        lb.blob(e.clone().add(vec(Math.cos(a)*.14,-(k/9)*.6,Math.sin(a)*.14)),.07,0xb06a2a,{squash:1.2,rough:.1,jitter:.08})
      }
    }
  },

  // Piúva: na seca sem folha e coberta de rosa-arroxeado; no resto do ano,
  // copa redonda verde de folhas digitadas.
  piuva(lb,rng,{variant,growth,season}){
    const trunkH=[5.5,5,6][variant]
    const pts=L.lowTrunk(lb,rng,{height:trunkH,radius:.34,top:.22,sides:6,segments:3,lean:.04,color:0x6b6157,flare:.4})
    const top=pts[pts.length-1]
    const bloom=season==='winter'&&growth>=.7
    const radius=[3.6,4.2,3.9][variant]*.62,height=[5.6,6,5.2][variant]
    const green=season==='spring'?0x6f9a40:0x4e7d36
    for(let i=0;i<3;i++){
      const az=i*tau/3+variant
      const br=L.lowBranch(lb,rng,top,az,.5,2.6,.17,0x6b6157,.15)
      const f=br[br.length-1]
      const tips=L.lowCanopy(lb,rng,f,{radius,height,blobs:[4,5,4][variant],color:green,bark:0x6b6157,shape:'round',
        bare:season==='winter'})
      if(season!=='winter')continue
      for(const tip of tips){
        if(!bloom){lb.blob(tip,radius*.18,0x8a7a4a,{squash:.7,rough:.3});continue}
        const r=radius*(.36+.12*rng())
        lb.blob(tip.clone().add(vec(0,r*.15,0)),r,rng()<.3?0xe07cbc:0xcf55a3,{squash:.72,rough:.3})
      }
      if(bloom)lb.blob(f.clone().add(vec(0,height*.3,0)),radius*.5,0xcf55a3,{squash:.72,rough:.25})
    }
    // Líder central: fecha o domo da copa por cima das pernadas.
    const crown=top.clone().add(vec(0,3.6,0))
    lb.prism([top.clone(),crown],[.14,.06],5,0x6b6157,{cap:false})
    if(season!=='winter')lb.blob(crown,radius*.85,green,{squash:.75,rough:.25})
    else if(bloom)lb.blob(crown,radius*.8,0xd968b0,{squash:.75,rough:.3})
  },

  // Taboa: folhas lineares altas e espiga canela fina com vão até a masculina.
  taboa(lb,rng,{variant,growth,season}){
    const dry=season==='winter'
    const green=[0x5a8d3e,0x4f8640,0x62923f][variant]
    const shoots=[3,2,4][variant]
    for(let s=0;s<shoots;s++){
      const a=s*2.4+variant,d=vec(Math.cos(a),0,Math.sin(a))
      const root=vec(d.x*.06*s,0,d.z*.06*s)
      const leaves=[11,12,10][variant]
      for(let i=0;i<leaves;i++){
        const az=a+(i-leaves/2)*.35+(rng()-.5)*.4
        const tall=(1.75+.5*rng())*(1-.08*s)
        const tilt=.08+.12*rng()+(i===0||i===leaves-1?.12:0)
        const color=dry&&i%2?0xb09a58:i%3===2?0x7aa04a:green
        // Duas lâminas empilhadas: a folha fica longa sem parecer um triângulo.
        const mid=root.clone().addScaledVector(L.dir(az,tilt),tall*.55)
        lb.quad(root.clone().add(vec(-Math.sin(az)*.022,0,Math.cos(az)*.022)),root.clone().add(vec(Math.sin(az)*.022,0,-Math.cos(az)*.022)),
          mid.clone().add(vec(Math.sin(az)*.016,0,-Math.cos(az)*.016)),mid.clone().add(vec(-Math.sin(az)*.016,0,Math.cos(az)*.016)),color,.1)
        lb.blade(mid,L.dir(az,tilt*2.2+.1),tall*.45,.032,dry?0xb8a060:color,{droop:.15})
      }
      if(growth>=.7&&(s===0||(s===1&&variant!==1))){
        const h0=[2.25,2.05,2.4][variant]*(s?.92:1),lean=.06+.04*s
        const top=vec(root.x+d.x*lean,h0,root.z+d.z*lean),at=t=>root.clone().lerp(top,t)
        lb.prism([root.clone(),at(.72)],[.012,.008],4,0x72954f,{cap:false})
        lb.prism([at(.72),at(.73),at(.83),at(.84)],[.012,.02,.02,.012],6,0x8a5530,{cap:false,jitter:.05})
        lb.prism([at(.84),at(.855)],[.005,.005],3,0x72954f,{cap:false})
        lb.prism([at(.855),at(.95)],[.008,.005],4,0xc9a35c,{cap:false})
        lb.prism([at(.95),top],[.003,.001],3,0x72954f,{cap:true})
      }
    }
  }
}
