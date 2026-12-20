import {profile,tree,community,species} from './perfil.js'
import * as F from './formas.js'

// Amazônia: vitória-régia, açaizeiro, açaí-solteiro, castanheira,
// seringueira, cacaueiro, guaraná, sumaúma e helicônia-pendente. Contrato em
// src/brasil/LEIA-ME.md.
//
// As árvores emergentes (castanheira, sumaúma) passam de 30 m: a copa é feita
// de "massas" de lâminas largas (função massa), que leem como folhagem de
// longe sem gastar milhares de folhas no nível 0.

const tau=Math.PI*2

export const profiles={
  vitoriaRegia:profile('amazonia','Vitória-régia','agua',.15,3.6,1.6,.02,9,22,0x4f7a2c,0x7d6a2e,true,
    {floating:true,evergreen:true,spread:.047,floor:.92,thin:.036,retention:.96}),
  acaizeiro:tree('amazonia','Açaizeiro','varzea',14,5,0x47702f,0x6a7a3a),
  castanheira:tree('amazonia','Castanheira-do-pará','terraFirme',35,16,0x3f6129,0x5a6a30),
  // Semidecídua: troca parte das folhas no auge da seca (dryLeaves).
  seringueira:tree('amazonia','Seringueira','varzea',22,8,0x4f7d34,0x8a7a34,{dryLeaves:.4}),
  // Açaí-solteiro: palmeira de estipe único da terra firme, com cone de
  // raízes-escora na base (o açaí-do-pará, E. oleracea, é de várzea e touceira).
  acaiSolteiro:tree('amazonia','Açaí-solteiro','terraFirme',18,6,0x46702e,0x6a7a3a),
  cacaueiro:tree('amazonia','Cacaueiro','subBosque',6,3.6,0x3f6a2a,0x6a6a2a),
  // pitch 5: guaranazal de Maués plantado em 5 x 5 m (Embrapa).
  guarana:profile('amazonia','Guaraná','guaranazal',2.5,5,1.4,.1,6,14,0x2f5a26,0x5a6a2a,false,
    {woody:true,evergreen:true}),
  sumauma:tree('amazonia','Sumaúma','varzea',40,20,0x6a9442,0x8a9a4a,{evergreen:false}),
  // Helicônia de cacho pendente (H. rostrata), da Amazônia ocidental. A ereta
  // da Mata Atlântica é heliconiaEreta (mata-atlantica.js).
  heliconia:profile('amazonia','Helicônia-pendente','varzea',2,1.5,.6,.12,6,14,0x3f7a35,0x6a8a3a,true,{evergreen:true})
}

export const taxa={
  vitoriaRegia:species('Victoria amazonica'),
  acaizeiro:species('Euterpe oleracea'),
  castanheira:species('Bertholletia excelsa'),
  seringueira:species('Hevea brasiliensis'),
  acaiSolteiro:species('Euterpe precatoria'),
  cacaueiro:species('Theobroma cacao'),
  guarana:species('Paullinia cupana'),
  sumauma:species('Ceiba pentandra'),
  heliconia:species('Heliconia rostrata')
}

// ---------------------------------------------------------------- funções locais

// Massa de folhagem: muitas lâminas espalhadas no volume de um elipsoide
// (mais densas por fora e por cima), com orientação variada para a copa ler
// cheia. n0 lâminas no nível 0 (silhueta), n1 menores nos níveis 1 e 2.
// mat2 (mais escuro) pinta o miolo e dá profundidade.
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

// Casco de copa: elipsoide irregular e fechado no material de folha. Dá
// volume e silhueta cheia de longe com poucas faces; as lâminas de massa()
// quebram o contorno por cima. Base levemente achatada e mais escura.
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
  // Fundo: leque fechando o anel de baixo.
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

// Galho grosso em tubo de seis lados (o stalk de formas.js tem 4 lados no
// nível 0 e fica quadrado em galhos de 30 cm).
function galho(b,h,rng,base,az,tilt,len,r,mat,level=0,bend=.3,sides=6){
  const path=F.curve(h,base,az,tilt,len,4,bend,rng)
  F.tube(b,h,path,t=>r*(1-.65*t),sides,mat,level,-.2,{cap:false})
  return path
}

// Estipe/tronco com base fora da origem (touceira de açaí).
function estipe(b,h,base,{height,radius,top,az,lean,mat,sides=7,segments=7,level=0}){
  const d=h.direction(az),path=[]
  for(let j=0;j<=segments;j++){
    const t=j/segments,off=lean*height*(t*.4+t*t*.6)
    path.push(h.vec(base.x+d.x*off,base.y+t*height,base.z+d.z*off))
  }
  F.tube(b,h,path,t=>radius+(top-radius)*t,sides,mat,level,-.2,{cap:false,joint:base})
  return path
}

// Quadrilátero com normal fixa (sapopemas, painel de sangria, bordas).
function quad(b,h,[p0,p1,p2,p3],n,mat,level,joint,t=.1,shade=1,birth=-.2){
  const a=b.point(p0,n,mat,t,-1,shade,joint,level,birth)
  const c=b.point(p1,n,mat,t,1,shade,joint,level,birth)
  const d=b.point(p2,n,mat,t,1,shade,joint,level,birth)
  const e=b.point(p3,n,mat,t,-1,shade,joint,level,birth)
  b.triangle(a,c,d,level);b.triangle(a,d,e,level)
}

// Sapopema (raiz tabular): lâmina grossa que desce do tronco até o chão em
// curva côncava. az = direção, r = raio do tronco.
function sapopema(b,h,az,{r,height,reach,thick,mat}){
  const d=h.direction(az),n=h.across(d),o=h.vec(),steps=7
  const pts=[]
  for(let i=0;i<=steps;i++){
    const s=i/steps
    const x=r*.55+(reach-r*.55)*s
    const y=height*Math.pow(1-s,1.7)+.02
    const w=thick*(1-.65*s)
    pts.push({x,y,w})
  }
  const at=(x,y,side,w)=>h.vec(d.x*x+n.x*side*w*.5,y,d.z*x+n.z*side*w*.5)
  for(const side of [-1,1]){
    const nn=n.clone().multiplyScalar(side)
    for(let i=1;i<pts.length;i++){
      const A=pts[i-1],B=pts[i]
      quad(b,h,[at(A.x,0,side,A.w),at(B.x,0,side,B.w),at(B.x,B.y,side,B.w),at(A.x,A.y,side,A.w)],nn,mat,0,o,A.y/height*.2,.85+.1*side)
    }
  }
  // Aresta de cima.
  for(let i=1;i<pts.length;i++){
    const A=pts[i-1],B=pts[i]
    const up=h.vec(d.x*(A.y-B.y),B.x-A.x,d.z*(A.y-B.y)).normalize()
    quad(b,h,[at(A.x,A.y,-1,A.w),at(B.x,B.y,-1,B.w),at(B.x,B.y,1,B.w),at(A.x,A.y,1,A.w)],up,mat,0,o,.15,1)
  }
}

// Folha composta trifoliolada (seringueira): pecíolo e três folíolos.
function trifolio(b,h,rng,base,az,{len,width,mat,stalk,level,birth=.08}){
  const tip=base.clone().add(h.vec(Math.cos(az)*len*.5,len*.12,Math.sin(az)*len*.5))
  b.stalk([base,tip],[.006,.004],stalk,level,3,birth)
  for(const s of [-.7,0,.7])b.blade(tip,az+s+(rng()-.5)*.2,len*(s?.8:1),-len*.15,len*.05,width,mat,level,2,birth+.02)
}

// Folha composta pinada (guaraná): ráquis com pares de folíolos e um terminal.
function pinada(b,h,rng,base,az,{len,leaflet,width,pairs=2,mat,stalk,level,birth=.06}){
  const path=F.curve(h,base,az,1.15,len,3,.4,rng)
  b.stalk(path,path.map(()=>.004),stalk,level,3,birth)
  for(let i=1;i<=pairs;i++){
    const p=F.along(path,i/(pairs+.6)),d=F.tangent(path,i/(pairs+.6)),a=Math.atan2(d.z,d.x)
    for(const s of [-1,1])b.blade(p,a+s*1.1,leaflet*(.8+.1*i),-leaflet*.12,leaflet*.05,width,mat,level,2,birth+.02)
  }
  const e=path[path.length-1],d=F.tangent(path,1)
  b.blade(e,Math.atan2(d.z,d.x),leaflet*1.1,-leaflet*.15,leaflet*.05,width*1.05,mat,level,2,birth+.02)
}

// Fruto em fuso com sulcos (cacau), pendurado de `q` na direção `down`.
function cabaca(b,h,q,{len,r,mat,level,sides=10,birth=.6,lean=h.vec()}){
  const path=[]
  for(let j=0;j<=5;j++){
    const t=j/5
    path.push(q.clone().add(h.vec(lean.x*len*t,-len*t,lean.z*len*t)))
  }
  F.tube(b,h,path,(t,a)=>r*Math.pow(Math.sin(Math.PI*(.1+.82*t)),.75)*(1+.1*Math.cos(a*5)),sides,mat,level,birth,
    {joint:q,shade:(t,a)=>.85+.15*Math.cos(a*5)})
}

// Folha flutuante da vitória-régia: disco plano com nervuras radiais e
// borda virada para cima (verde por dentro, vinho por fora), com um entalhe.
function folhaVitoria(b,h,c,R,{rim,mat,inner,outer,notch,level=0,sides=28}){
  const fr=[0,.28,.55,.8,.95]
  const rimAt=a=>{
    const da=Math.atan2(Math.sin(a-notch),Math.cos(a-notch))
    return rim*(1-.85*Math.exp(-((da/.09)**2)))
  }
  const up=h.vec(0,1,0)
  const rings=[]
  for(const [k,f] of fr.entries()){
    const ring=[]
    const n=k?sides:1
    for(let i=0;i<n;i++){
      const a=i*tau/sides
      const p=h.vec(c.x+Math.cos(a)*R*f,c.y+.006+.008*f*f,c.z+Math.sin(a)*R*f)
      // Nervuras: raios claros alternados com bolsas mais escuras.
      const shade=k?(i%2?.86:1.06)*(.92+.1*f):1.05
      ring.push(b.point(p,up,mat,f,Math.cos(a),shade,c,level,-.2))
    }
    rings.push(ring)
  }
  for(let i=0;i<sides;i++)b.triangle(rings[0][0],rings[1][(i+1)%sides],rings[1][i],level)
  for(let k=2;k<rings.length;k++)for(let i=0;i<sides;i++){
    const a=rings[k-1][i],bb=rings[k-1][(i+1)%sides],cc=rings[k][(i+1)%sides],d=rings[k][i]
    b.triangle(a,bb,cc,level);b.triangle(a,cc,d,level)
  }
  // Borda: parede interna (verde-avermelhada) e externa (vinho).
  for(let i=0;i<sides;i++){
    const a0=i*tau/sides,a1=(i+1)*tau/sides
    const p=(a,f,y)=>h.vec(c.x+Math.cos(a)*R*f,c.y+y,c.z+Math.sin(a)*R*f)
    const y0=.006+.008*.95*.95
    const inN=h.vec(-Math.cos((a0+a1)/2),.3,-Math.sin((a0+a1)/2)).normalize()
    quad(b,h,[p(a0,.95,y0),p(a1,.95,y0),p(a1,1,rimAt(a1)),p(a0,1,rimAt(a0))],inN,inner,level,c,.95,1)
    const outN=inN.clone().multiplyScalar(-1);outN.y=.2;outN.normalize()
    quad(b,h,[p(a0,.99,-.01),p(a1,.99,-.01),p(a1,1.015,rimAt(a1)),p(a0,1.015,rimAt(a0))],outN,outer,level,c,1,.95)
    // Lábio da borda, para a aba ler grossa de perto.
    if(level<2)quad(b,h,[p(a0,1,rimAt(a0)),p(a1,1,rimAt(a1)),p(a1,1.015,rimAt(a1)),p(a0,1.015,rimAt(a0))],up,outer,Math.min(2,level+1),c,1,1.1)
  }
}

// Flor da vitória-régia: sépalas abertas e camadas de pétalas em taça.
function florVitoria(b,h,rng,c,{r,sepal,petal,inner,level=0}){
  const up=h.vec(0,1,0)
  const layers=[[4,.12,r*1.05,sepal],[10,.3,r,petal],[10,.62,r*.8,petal],[9,1.05,r*.55,inner]]
  for(const [k,[n,e,len,mat]] of layers.entries()){
    for(let i=0;i<n;i++){
      const a=i*tau/n+k*.37+(rng()-.5)*.15
      const d=h.direction(a).multiplyScalar(Math.cos(e)).addScaledVector(up,Math.sin(e))
      const nn=up.clone().multiplyScalar(Math.cos(e)).addScaledVector(h.direction(a),-Math.sin(e))
      b.petal(c.clone().add(h.vec(0,k*.008,0)),d,nn,len,mat,k<2?level:Math.min(2,level+1),.45)
    }
  }
}

// Infrutescência de açaí: eixo que sai abaixo do palmito e ráquilas
// pendentes carregadas de frutos roxos.
function cachoAcai(b,h,rng,base,az,{len,fruit,axis,big}){
  const d=h.direction(az)
  const end=base.clone().add(h.vec(d.x*len*.45,-len*.1,d.z*len*.45))
  b.stalk([base,end],[.02,.012],axis,0,3,.5)
  // Massa escura que segura a silhueta de longe.
  const core=end.clone().add(h.vec(d.x*len*.12,-len*.4,d.z*len*.12))
  for(let i=0;i<7;i++){
    const a=i*2.39996+rng(),y=(i/6-.5)*len*.5
    F.berry(b,h,core.clone().add(h.vec(Math.cos(a)*len*.1,y,Math.sin(a)*len*.1)),len*.1,fruit,0,.6,1.2)
  }
  for(let i=0;i<12;i++){
    const a=az+(rng()-.5)*2.2
    const tip=end.clone().add(h.vec(Math.cos(a)*len*.3,-len*(.55+.3*rng()),Math.sin(a)*len*.3))
    b.thread(end,tip,.008,a,axis,1,.5)
    if(big)for(let f=0;f<6;f++){
      const p=end.clone().lerp(tip,.25+.75*f/6).add(h.vec((rng()-.5)*.03,0,(rng()-.5)*.03))
      F.berry(b,h,p,.017,fruit,f%2?1:2,.6)
    }
  }
}

// ---------------------------------------------------------------- formas

export const shapes={
  // Folhas redondas flutuantes de 1 a 2 m com a aba virada; flor branca
  // (primeira noite) ou rosa (segunda noite).
  vitoriaRegia(b,rng,h,variant,compact){
    const top=h.paint(0x557f2e,0x6f7a33,.4,1)
    const inner=h.paint(0x7f6a34,0x8a5a30,.4,1)
    const outer=h.paint(0x8b2f2c,0x7a2a26,.35,1)
    const white=h.paint(0xf6f3ea,0xf2e8de,.6,3)
    const pink=h.paint(0xe58aa8,0xc85a86,.6,3)
    const center=h.paint(0xf2c0c8,0xd88aa0,.6,3)
    const sepal=h.paint(0x6a3a34,0x5a3a2a,.3,3)
    const n=[3,4,5][variant]
    const pads=[]
    for(let i=0;i<n;i++){
      const R=[.95,.75,.6,.5,.45][i]*(.9+.2*rng())*[1,1.05,.95][variant]
      // Encaixa a folha nova sem sobrepor as outras.
      let c
      for(let tries=0;tries<30;tries++){
        const a=rng()*tau,dist=i?(R+pads[0].R)*(.95+.3*rng()):0
        c=h.vec(Math.cos(a)*dist,0,Math.sin(a)*dist)
        if(pads.every(p=>Math.hypot(p.c.x-c.x,p.c.z-c.z)>p.R+R+.03))break
      }
      pads.push({c,R})
      folhaVitoria(b,h,c,R,{rim:[.09,.08,.1][variant]*Math.min(1,R+.25),mat:top,inner,outer,notch:rng()*tau,
        sides:compact?16:28})
    }
    // Flor entre as folhas.
    const a=rng()*tau,p0=pads[0]
    const fc=h.vec(Math.cos(a)*(p0.R+.15),.02,Math.sin(a)*(p0.R+.15))
    florVitoria(b,h,rng,fc,{r:.17,sepal,petal:variant===1?pink:white,inner:variant===1?pink:center})
    if(variant===2&&!compact){
      // Botão espinhoso ainda fechado.
      const bc=h.vec(-Math.cos(a)*(p0.R+.1),.05,-Math.sin(a)*(p0.R+.1))
      F.berry(b,h,bc,.05,sepal,1,.4,1.5)
    }
  },

  // Palmeira em touceira: estipes finos, palmito verde-oliva, folíolos
  // pendentes e cachos de açaí roxo-escuro abaixo do palmito.
  acaizeiro(b,rng,h,variant,compact){
    const bark=h.paint(0x8a8576,0x8a8576,.02,0)
    const shaft=h.paint(0x6f7a3e,0x7a5e46,.1,0)
    const leaf=h.paint(0x4a7531,0x6a7a3a,.25,1)
    const rachis=h.paint(0x6a7a3c,0x7a7a40,.1,0)
    const fruit=h.paint(0x2e1a2c,0x26142a,.05,4)
    const axis=h.paint(0x8a6a3a,0x7a5a30,.05,0)
    const stems=[4,5,6][variant]-(compact?1:0)
    const H=[14,13,15][variant]
    for(let s=0;s<stems;s++){
      const az=s*2.39996+variant
      const off=s?.25+.25*rng():.05
      const base=h.vec(Math.cos(az)*off,0,Math.sin(az)*off)
      const k=s?.55+.4*rng():1
      const stipe=H*.8*k
      const path=estipe(b,h,base,{height:stipe,radius:.09,top:.075,az,lean:(s?.04+.05*rng():.015),mat:bark,sides:7})
      const top=path[path.length-1]
      const crownTop=top.clone().add(h.vec(0,H*.09*k,0))
      b.stalk([top,crownTop],[.1,.075],shaft,0,7,-.2)
      const n=Math.round((compact?7:10)*(s?.85:1))
      for(let i=0;i<n;i++){
        const a=i*2.39996+rng()*.3
        const tilt=.2+1.25*(i/n)+rng()*.15
        const L=3.1*k*(.85+.3*rng())
        const fp=F.curve(h,crownTop,a,tilt,L,5,1,rng)
        b.stalk(fp,fp.map((_,j)=>.03*(1-.75*j/(fp.length-1))),rachis,0,3,-.2,fp[0])
        const pairs=compact?10:24
        for(let j=1;j<=pairs;j++){
          const t=.08+.9*j/pairs,p=F.along(fp,t),d=F.tangent(fp,t),ad=Math.atan2(d.z,d.x)
          const len=1.0*k*Math.sin(Math.PI*(.2+.75*t))
          const lvl=j%2===0?0:(j%4===1?1:2)
          // Folíolos pendentes: caem quase na vertical, como franja.
          for(const side of [-1,1])b.blade(p,ad+side*(1.25+.2*rng()),len*.25,-len*.92,-len*.04,.032,leaf,lvl,2,.05)
        }
      }
      if(s<3)for(let c=0;c<(s?1:2);c++)cachoAcai(b,h,rng,top.clone().add(h.vec(0,-.05-.25*c,0)),az+c*2.6+.8,{len:.9*k,fruit,axis,big:!compact})
    }
  },

  // Palmeira de estipe único, fino e alto, sobre um cone de raízes-escora
  // avermelhadas; palmito verde, folíolos muito pendentes e cachos de açaí.
  acaiSolteiro(b,rng,h,variant,compact){
    const bark=h.paint(0x8e8a7a,0x8a8574,.02,0)
    const root=h.paint(0x9a4c34,0x8a4630,.06,0)
    const shaft=h.paint(0x6c8a3e,0x7a7a44,.1,0)
    const leaf=h.paint(0x46702e,0x627a38,.25,1)
    const rachis=h.paint(0x6a7a3c,0x7a7a40,.1,0)
    const fruit=h.paint(0x2e1a2c,0x26142a,.05,4)
    const axis=h.paint(0x8a6a3a,0x7a5a30,.05,0)
    const H=[18,16,20][variant]
    const stipe=H*.8
    const path=estipe(b,h,h.vec(0,.6,0),{height:stipe-.6,radius:.11,top:.085,az:rng()*tau,lean:.012+.008*variant,mat:bark,sides:8,segments:8})
    // Cone de raízes-escora: saem do estipe entre 0,3 e 1,1 m e abrem até o chão.
    const nr=compact?8:[16,13,18][variant]
    for(let i=0;i<nr;i++){
      const az=i*2.39996+rng()*.3,d=h.direction(az)
      const y=.35+.8*rng(),reach=.28+.25*rng()+y*.15
      const s=h.vec(d.x*.07,y,d.z*.07),m=h.vec(d.x*reach*.55,y*.42,d.z*reach*.55),e=h.vec(d.x*reach,0,d.z*reach)
      b.stalk([s,m,e],[.022,.02,.016],root,i%3===2?1:0,4,-.2)
    }
    b.stalk([h.vec(0,0,0),h.vec(0,.62,0)],[.06,.1],root,0,6,-.2)
    const top=path[path.length-1]
    const crownTop=top.clone().add(h.vec(0,H*.1,0))
    b.stalk([top,top.clone().lerp(crownTop,.5),crownTop],[.12,.115,.085],shaft,0,7,-.2)
    const n=compact?8:[12,10,13][variant]
    for(let i=0;i<n;i++){
      const a=i*2.39996+rng()*.3
      const tilt=.25+1.15*(i/n)+rng()*.12
      const L=3.2*(.85+.25*rng())
      const fp=F.curve(h,crownTop,a,tilt,L,5,1.05,rng)
      b.stalk(fp,fp.map((_,j)=>.034*(1-.75*j/(fp.length-1))),rachis,0,3,-.2,fp[0])
      const pairs=compact?10:26
      for(let j=1;j<=pairs;j++){
        const t=.08+.9*j/pairs,p=F.along(fp,t),d=F.tangent(fp,t),ad=Math.atan2(d.z,d.x)
        const len=1.05*Math.sin(Math.PI*(.2+.75*t))
        const lvl=j%2===0?0:(j%4===1?1:2)
        // Folíolos pendurados na vertical, como franja (mais que no açaí-do-pará).
        for(const side of [-1,1])b.blade(p,ad+side*(1.35+.15*rng()),len*.18,-len*.96,-len*.03,.03,leaf,lvl,2,.05)
      }
    }
    const bunches=compact?1:2
    for(let c=0;c<bunches;c++)cachoAcai(b,h,rng,top.clone().add(h.vec(0,-.08-.3*c,0)),rng()*tau+c*2.8,{len:1,fruit,axis,big:!compact})
  },

  // Emergente de tronco reto e cilíndrico, sem galhos até o alto, e copa em
  // guarda-chuva; ouriços marrons pendurados.
  castanheira(b,rng,h,variant,compact){
    const bark=h.paint(0x5e5246,0x5a4e42,.02,0)
    const leaf=h.paint(0x456a2c,0x55702e,.2,1)
    const dark=h.paint(0x2f4c22,0x3e5426,.15,1)
    const fruit=h.paint(0x6b4a2a,0x5a3c22,.05,4)
    const H=[35,31,38][variant]
    const fuste=H*[.7,.66,.72][variant]
    const path=F.trunk(b,h,rng,{height:fuste,radius:[1,.85,1.1][variant],top:.6,lean:.008,segments:5,wobble:.004,
      mat:bark,sides:10,flare:.4})
    const top=path[path.length-1]
    const R=H*[.3,.28,.27][variant]
    const crownTop=H-top.y
    const nb=compact?5:[6,7,8][variant]
    const clumps=[]
    // Guia central curto, escondido na copa.
    galho(b,h,rng,top,rng()*tau,.15,crownTop*.45,.5,bark,0,0)
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5
      const tilt=.85+.25*rng()
      const len=R/Math.sin(tilt)*(.8+.25*rng())
      const bp=galho(b,h,rng,F.along(path,.94+.06*rng()),az,tilt,len,.38,bark,0,.2)
      clumps.push({c:bp[bp.length-1].clone().add(h.vec(0,1.4,0)),r:R*.36})
      // Galho secundário no meio do primário.
      const sp=galho(b,h,rng,F.along(bp,.5),az+(rng()-.5)*1.4,tilt-.3,len*.5,.16,bark,0,.2,5)
      clumps.push({c:sp[sp.length-1].clone().add(h.vec(0,1.2,0)),r:R*.3})
    }
    clumps.push({c:top.clone().add(h.vec(0,crownTop*.6,0)),r:R*.6,big:true})
    for(const {c,r,big} of clumps){
      const ry=big?crownTop*.38:crownTop*.26
      casco(b,h,rng,c,{rx:r*.85,ry:ry*.85,mat:dark,sides:compact?7:10,rings:compact?3:5})
      massa(b,h,rng,c,{rx:r,ry,n0:Math.round((compact?1.2:2.6)*r*ry*(big?1.4:1)),n1:compact?0:Math.round(1.5*r*ry),
        len:1.7,width:1.1,mat:leaf,mat2:dark})
      if(!compact&&!big)for(let f=0;f<3;f++){
        const p=c.clone().add(h.vec((rng()-.5)*r*.8,-ry*.6,(rng()-.5)*r*.8))
        F.berry(b,h,p,.11,fruit,1,.6)
      }
    }
  },

  // Tronco claro com o painel de sangria em espiral e a tigelinha;
  // copa ovalada de folhas trifolioladas.
  seringueira(b,rng,h,variant,compact){
    const bark=h.paint(0xa39a86,0x9a907c,.02,0)
    const leaf=h.paint(0x4c7a32,0x7a7a30,.25,1)
    const stalk=h.paint(0x5a6a30,0x6a6a30,.1,0)
    const panel=h.paint(0x9a7a50,0x8a6a44,.02,0)
    const cut=h.paint(0x4a3424,0x4a3424,.02,0)
    const latex=h.paint(0xf4f1e8,0xf0ece0,.3,4)
    const cup=h.paint(0x3a3430,0x3a3430,.05,4)
    const H=[22,20,24][variant]
    const fuste=H*[.42,.38,.46][variant]
    const r0=[.38,.34,.42][variant],r1=r0*.6
    const path=F.trunk(b,h,rng,{height:fuste,radius:r0,top:r1,lean:.02+.02*variant,segments:6,wobble:.01,mat:bark,sides:9,flare:.15})
    // Painel de sangria: faixa em meia espiral descendo da esquerda para a
    // direita (~30°), cortes antigos paralelos e o corte novo com látex.
    const y0=1.55,slope=.3,a0=rng()*tau,span=Math.PI
    const surf=(a,y,dr=.012)=>{
      const t=y/fuste,c=F.along(path,t),r=r0+(r1-r0)*t+dr
      return h.vec(c.x+Math.cos(a)*r,y,c.z+Math.sin(a)*r)
    }
    const steps=10
    for(let i=0;i<steps;i++){
      const aA=a0+span*i/steps,aB=a0+span*(i+1)/steps
      const yA=y0-slope*r0*span*i/steps,yB=y0-slope*r0*span*(i+1)/steps
      const n=h.vec(Math.cos((aA+aB)/2),0,Math.sin((aA+aB)/2))
      quad(b,h,[surf(aA,yA-.55),surf(aB,yB-.55),surf(aB,yB),surf(aA,yA)],n,panel,0,h.vec(),.05,1)
      if(!compact){
        for(let k=1;k<6;k++){
          const dy=.09*k
          quad(b,h,[surf(aA,yA-dy-.012,.016),surf(aB,yB-dy-.012,.016),surf(aB,yB-dy,.016),surf(aA,yA-dy)],n,cut,1,h.vec(),.05,1)
        }
        quad(b,h,[surf(aA,yA-.02,.02),surf(aB,yB-.02,.02),surf(aB,yB+.005,.02),surf(aA,yA+.005,.02)],n,latex,1,h.vec(),.05,1.1)
      }
    }
    if(!compact){
      // Bica e tigelinha no ponto mais baixo do corte.
      const aE=a0+span,yE=y0-slope*r0*span
      const p=surf(aE,yE-.02,.02),q=surf(aE,yE-.32,.09)
      b.thread(p,surf(aE,yE-.25,.025),.012,aE+Math.PI/2,latex,1,.3)
      F.berry(b,h,q,.075,cup,1,-.2,.55)
      F.berry(b,h,q.clone().add(h.vec(0,.03,0)),.06,latex,1,-.2,.15)
    }
    // Copa ovalada.
    const top=path[path.length-1]
    const nb=compact?4:[5,6,6][variant]
    const crown=H-fuste
    const tips=[]
    galho(b,h,rng,top,rng()*tau,.1,crown*.6,r1,bark,0,0,6)
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.6
      const tilt=.35+.35*rng()
      const len=crown*.6*(.8+.3*rng())
      const bp=galho(b,h,rng,F.along(path,.75+.25*rng()),az,tilt,len,.16,bark,0,.3,5)
      tips.push(F.along(bp,.55),bp[bp.length-1])
      const sp=galho(b,h,rng,F.along(bp,.4),az+(rng()<.5?-1:1)*(.6+.4*rng()),tilt+.3,len*.45,.06,bark,1,.2,4)
      tips.push(sp[sp.length-1])
    }
    tips.push(top.clone().add(h.vec(0,crown*.72,0)))
    const dark=h.paint(0x3f6a2c,0x5a6a2a,.2,1)
    for(const [i,c] of tips.entries()){
      const last=i===tips.length-1
      const rx=last?crown*.26:crown*.16,ry=last?crown*.22:crown*.14
      casco(b,h,rng,c,{rx:rx*.7,ry:ry*.7,mat:dark,sides:compact?6:8,rings:compact?3:4,rough:.35})
      massa(b,h,rng,c,{rx,ry,n0:Math.round((compact?2:5)*rx*ry),n1:compact?0:Math.round(3*rx*ry),
        len:1.1,width:.7,mat:leaf,mat2:dark})
      if(!compact&&i%2)for(let k=0;k<6;k++){
        const az=rng()*tau,p=c.clone().add(h.vec(Math.cos(az)*crown*.18,(rng()-.3)*crown*.15,Math.sin(az)*crown*.18))
        trifolio(b,h,rng,p,az,{len:.4,width:.16,mat:leaf,stalk,level:2})
      }
    }
  },

  // Árvore de sub-bosque com forquilha baixa (jorquete), folhas grandes
  // pendentes e frutos presos direto no tronco e nos galhos grossos.
  cacaueiro(b,rng,h,variant,compact){
    const bark=h.paint(0x6a5a48,0x625240,.02,0)
    const leaf=h.paint(0x3f6a2a,0x5a6a2a,.25,1)
    const young=h.paint(0x9a5a3a,0x7a6a2a,.3,1)
    const pods=[h.paint(0xe4b628,0xd8a020,.1,4),h.paint(0xd2552a,0xc04822,.1,4),h.paint(0x8fa23a,0xc0a030,.1,4)]
    const flower=h.paint(0xf2e6e0,0xe8c8c8,.5,3)
    const H=[6,5.2,6.8][variant]
    const jorq=[1.5,1.2,1.8][variant]
    const path=F.trunk(b,h,rng,{height:jorq,radius:.12,top:.1,lean:.04,segments:3,wobble:.02,mat:bark,sides:8})
    const top=path[path.length-1]
    const nb=[3,4,5][variant]
    const limbs=[],main=[]
    const dark=h.paint(0x2f5622,0x4a5a26,.2,1)
    for(let i=0;i<nb;i++){
      const az=i*tau/nb+rng()*.5
      const tilt=.6+.3*rng()
      const len=(H-jorq)*(.95+.15*rng())
      const bp=galho(b,h,rng,top,az,tilt,len,.075,bark,0,.45,5)
      limbs.push(bp);main.push(bp)
      for(let k=0;k<3;k++){
        const s=F.along(bp,.3+.22*k),a2=az+(k%2?.9:-.9)+(rng()-.5)*.4
        limbs.push(F.branch(b,h,rng,s,a2,tilt+.25,len*(.5-.08*k),.03,bark,k?1:0,.45))
      }
      // Massa de folhas pendentes na ponta de cada galho mestre.
      const tip=bp[bp.length-1]
      casco(b,h,rng,tip.clone().add(h.vec(0,-.25,0)),{rx:.85,ry:.6,mat:dark,sides:compact?6:8,rings:compact?3:4})
      massa(b,h,rng,tip.clone().add(h.vec(0,-.2,0)),{rx:1,ry:.75,n0:compact?14:30,n1:compact?0:20,len:.42,width:.16,
        mat:leaf,mat2:dark,droop:.9,spread:.8})
    }
    // Copa contínua: casco baixo e largo que une as pontas dos galhos.
    const crownC=top.clone().add(h.vec(0,(H-jorq)*.58,0))
    casco(b,h,rng,crownC,{rx:(H-jorq)*.48,ry:(H-jorq)*.28,mat:dark,sides:compact?7:10,rings:compact?3:4,rough:.3})
    massa(b,h,rng,crownC,{rx:(H-jorq)*.5,ry:(H-jorq)*.32,n0:compact?20:50,len:.42,width:.16,mat:leaf,mat2:dark,droop:.9,spread:.8})
    // Folhas grandes pendentes em tufos ao longo dos ramos.
    for(const bp of limbs){
      const n=compact?3:6
      for(let j=0;j<n;j++){
        const t=.25+.75*j/(n-1),p=F.along(bp,t)
        const cnt=compact?3:6
        for(let k=0;k<cnt;k++){
          const az=k*tau/cnt+rng()*.8
          const lvl=k<2?0:k<4?1:2
          const L=(lvl?.32:.4)*(.85+.3*rng())
          const mat=j===n-1&&k===cnt-1&&rng()<.6?young:k%3?leaf:dark
          b.blade(p,az,L*.4,-L*.85,L*.05,lvl?.12:.15,mat,lvl,3,.05+rng()*.1,true,.1)
        }
      }
    }
    // Caulifloria: frutos no tronco e na base dos galhos grossos.
    const nf=compact?5:[9,11,14][variant]
    for(let i=0;i<nf;i++){
      const onTrunk=i<nf*.6
      let c,r
      if(onTrunk){
        const t=.25+.7*rng();c=F.along(path,t);r=.12
      }else{
        const bp=main[i%main.length];const t=.06+.28*rng();c=F.along(bp,t);r=.07*(1-.65*t)
      }
      const a=onTrunk?i*2.39996+rng()*.4:rng()*tau,out=h.direction(a)
      const q=c.clone().addScaledVector(out,r+.05)
      cabaca(b,h,q,{len:.22+.06*rng(),r:.075,mat:pods[Math.floor(rng()*3)],level:i<6?0:1,sides:compact?6:10,
        lean:out.clone().multiplyScalar(.25)})
    }
    if(!compact)for(let i=0;i<10;i++){
      const c=F.along(path,.2+.7*rng()),a=rng()*tau,p=c.clone().addScaledVector(h.direction(a),.11)
      b.petal(p,h.direction(a),h.vec(0,1,0),.012,flower,2,.5)
    }
  },

  // Arbusto escandente: ramos arqueados, folhas compostas de cinco folíolos
  // e cachos de cápsulas vermelhas que abrem mostrando o "olho".
  guarana(b,rng,h,variant,compact){
    const bark=h.paint(0x6a5a3e,0x6a5a3e,.03,0)
    const leaf=h.paint(0x2f5a26,0x4a6a2a,.25,1)
    const stalk=h.paint(0x4a5a2a,0x5a5a2a,.1,0)
    const red=h.paint(0xd02a1e,0xb82418,.1,4)
    const aril=h.paint(0xf4f0e4,0xf0ece0,.2,4)
    const seed=h.paint(0x1a1412,0x1a1412,.05,4)
    const ns=[6,7,8][variant]-(compact?2:0)
    const H=[2.5,2.2,2.8][variant]
    const dark=h.paint(0x234a1e,0x3a5a24,.2,1)
    const stems=[]
    for(let i=0;i<ns;i++){
      const az=i*tau/ns+rng()*.6
      const tilt=.08+.35*rng()
      const len=H*(1.05+.2*rng())
      const sp=F.curve(h,h.vec(),az,tilt,len,6,1.1+rng()*.5,rng)
      b.stalk(sp,sp.map((_,j)=>.016*(1-.6*j/(sp.length-1))),bark,0,4,-.2,sp[0])
      stems.push({sp,az})
    }
    // Ramagem densa do arbusto: folíolos soltos no nível 0 para a silhueta.
    casco(b,h,rng,h.vec(0,H*.5,0),{rx:H*.2,ry:H*.2,mat:dark,sides:compact?7:9,rings:compact?3:4,bottom:.6,rough:.25})
    massa(b,h,rng,h.vec(0,H*.55,0),{rx:H*.36,ry:H*.34,n0:compact?40:90,len:.26,width:.1,mat:leaf,mat2:dark,flat:.5,spread:1.4})
    for(const {sp,az} of stems){
      const n=compact?5:12
      for(let j=0;j<n;j++){
        const t=.2+.8*j/(n-1),p=F.along(sp,t)
        const a=az+(j%2?1.6:-1.6)+(rng()-.5)*.6
        pinada(b,h,rng,p,a,{len:.24,leaflet:.18,width:.075,mat:j%2?leaf:dark,stalk,level:j%3===0?0:j%3===1?1:2})
        if(!compact&&j%2===1)pinada(b,h,rng,p,a+Math.PI,{len:.22,leaflet:.16,width:.07,mat:leaf,stalk,level:j%4===1?1:2})
      }
    }
    // Cachos de frutos pendentes na superfície da ramagem (onde se veem).
    const nc=compact?5:[9,8,11][variant]
    for(let k=0;k<nc;k++){
      const az=k*2.39996+rng()*.4,ny=-.15+.7*rng(),s=Math.sqrt(1-ny*ny)
      const c=h.vec(Math.cos(az)*s*(H*.36+.22),H*.52+ny*H*.36,Math.sin(az)*s*(H*.36+.22))
      const out=h.direction(az),end=c.clone().add(h.vec(out.x*.05,-.26,out.z*.05))
      b.stalk([c,end],[.006,.004],stalk,1,3,.5)
      const nf=compact?6:14
      for(let f=0;f<nf;f++){
        const a=az+(rng()-.5)*2.4,d=h.direction(a)
        const p=c.clone().lerp(end,f/nf).add(h.vec(d.x*.045,-.01,d.z*.045))
        const lvl=f<7?0:1
        F.berry(b,h,p,.042,red,lvl,.6,1.15)
        if(!compact&&f%2===0){
          // Cápsula aberta: arilo branco e semente preta, como um olho.
          F.berry(b,h,p.clone().addScaledVector(d,.03),.026,aril,lvl,.75)
          F.berry(b,h,p.clone().addScaledVector(d,.052),.015,seed,lvl,.75)
        }
      }
    }
  },

  // Gigante com sapopemas enormes, tronco cinza liso e copa larga achatada.
  sumauma(b,rng,h,variant,compact){
    const bark=h.paint(0x9a998c,0x929084,.02,0)
    const leaf=h.paint(0x6a9442,0x8a9a4a,.25,1)
    const pod=h.paint(0x6a5a3a,0xd8d2c0,.1,4)
    const H=[40,36,44][variant]
    const fuste=H*[.76,.74,.78][variant]
    const r0=[1.4,1.25,1.55][variant]
    const path=F.trunk(b,h,rng,{height:fuste,radius:r0,top:r0*.6,lean:.006,segments:5,wobble:.003,mat:bark,sides:12,flare:.25})
    const nbut=compact?4:[5,6,7][variant]
    for(let i=0;i<nbut;i++){
      const az=i*tau/nbut+(rng()-.5)*.5
      sapopema(b,h,az,{r:r0,height:H*(.17+.06*rng()),reach:r0+H*(.13+.06*rng()),thick:.4,mat:bark})
    }
    const top=path[path.length-1]
    const R=H*[.45,.42,.48][variant]
    const crown=H-fuste
    const clumps=[]
    const tiers=compact?1:2
    const dark=h.paint(0x4a7432,0x6a7a3a,.2,1)
    for(let t=0;t<tiers;t++){
      const nb=compact?5:[6,7,7][variant]-t
      for(let i=0;i<nb;i++){
        const az=i*tau/nb+t*.5+rng()*.4
        const tilt=1.3-.15*t+rng()*.1
        const len=R*(t?.65:1)*(.8+.25*rng())
        const base=F.along(path,t?1:.93)
        const bp=galho(b,h,rng,base,az,tilt,len,t?.32:.45,bark,0,-.25,t?5:6)
        clumps.push({c:bp[bp.length-1].clone().add(h.vec(0,crown*.18,0)),r:R*.32})
        clumps.push({c:F.along(bp,.55).add(h.vec(0,crown*.22,0)),r:R*.25})
      }
    }
    clumps.push({c:top.clone().add(h.vec(0,crown*.45,0)),r:R*.4})
    for(const {c,r} of clumps){
      const ry=crown*.17
      casco(b,h,rng,c,{rx:r*.85,ry:ry*.8,mat:dark,sides:compact?7:10,rings:compact?3:4,bottom:.3})
      massa(b,h,rng,c,{rx:r,ry,n0:Math.round((compact?1:2.4)*r*ry),n1:compact?0:Math.round(1.2*r*ry),len:1.9,width:1.2,
        mat:leaf,mat2:dark,flat:.1,spread:.7})
      if(!compact&&rng()<.5)F.berry(b,h,c.clone().add(h.vec(0,-crown*.12,0)),.12,pod,2,.6,1.8)
    }
  },

  // Touceira de pseudocaules com folhas eretas de bananeira estreita e
  // inflorescência pendente em zigue-zague, brácteas vermelhas de ponta amarela.
  heliconia(b,rng,h,variant,compact){
    const stem=h.paint(0x58783a,0x6a7a3c,.1,0)
    const leaf=h.paint(0x3f7a35,0x5d8436,.28,1)
    const red=h.paint(0xd8271c,0xc4221a,.25,3)
    const yellow=h.paint(0xf3cf2c,0xe8c22a,.25,3)
    const lip=h.paint(0x6c9a3a,0x6c9a3a,.2,3)
    const H=[2,1.7,2.35][variant]
    const shoots=compact?3:4+variant
    const tops=[]
    for(let s=0;s<shoots;s++){
      const az=s*2.39996+rng()*.4,r=.06+.12*rng(),d=h.direction(az)
      const base=h.vec(d.x*r,0,d.z*r)
      const sh=H*(.42+.16*rng())
      const top=base.clone().add(h.vec(d.x*sh*.08,sh,d.z*sh*.08))
      b.stalk([base,base.clone().lerp(top,.5),top],[.035,.03,.024],stem,0,5,-.2)
      tops.push({top,az})
      const leaves=compact?2:3
      for(let k=0;k<leaves;k++){
        const la=az+k*2.3+(rng()-.5)*.6
        const pet=F.curve(h,top,la,.25+.15*k,H*.12,2,.1,rng)
        b.stalk(pet,pet.map(()=>.014),stem,0,3,-.1)
        const L=H*(.5+.1*rng())*(1-k*.12)
        b.blade(pet[2],la,L*.55,L*.78,L*.1,L*.24,leaf,0,6,-.05+k*.05,true,.12)
      }
    }
    // Inflorescências pendentes saindo do alto de alguns pseudocaules.
    const flowers=compact?1:1+(variant>0?1:0)
    for(let f=0;f<flowers;f++){
      const {top,az}=tops[f%tops.length],d=h.direction(az),side=h.across(d)
      const p0=top.clone().add(h.vec(0,H*.12,0))
      b.stalk([top,p0],[.02,.016],stem,0,4,.3)
      const p1=p0.clone().add(h.vec(d.x*.12,.03,d.z*.12)),p2=p1.clone().add(h.vec(d.x*.06,-.08,d.z*.06))
      const n=compact?6:[9,7,11][variant]
      const L=[.55,.42,.65][variant]
      const path=[p0,p1,p2]
      for(let k=1;k<=n;k++){
        const z=(k%2?1:-1)*.015
        path.push(p2.clone().add(h.vec(side.x*z,-L*k/n,side.z*z)))
      }
      b.stalk(path,path.map((_,j)=>.012*(1-.5*j/path.length)),red,0,4,.35)
      const sa=Math.atan2(side.z,side.x)
      for(let k=1;k<=n;k++){
        const node=path[k+2],t=k/n,s=k%2?0:Math.PI
        const span=.15*(1-.5*t)+.04,rise=span*.7
        b.blade(node,sa+s,span,rise,.015,.075*(1-.35*t),red,0,3,.38,true,.35)
        const dd=h.direction(sa+s)
        const q=node.clone().add(h.vec(dd.x*span*.7,rise*.7+.005,dd.z*span*.7))
        b.blade(q,sa+s,span*.34,rise*.34,.003,.065*(1-.35*t),yellow,0,2,.4,true,.3)
        if(!compact)b.blade(node.clone().add(h.vec(0,.006,0)),sa+s,span*.5,rise*.4,.005,.018,lip,2,2,.42,true,.2)
      }
    }
  }

}

export const communities={
  // Lago de várzea com vitórias-régias (a chave segue 'igapo' por
  // compatibilidade; a vitória-régia é de água branca, não de igapó).
  igapo:community(.2,.98,.04,.6,0,['vitoriaRegia']),
  // Várzea: açaizais, seringueiras e sumaúmas na beira do rio; helicônias
  // pendentes nas clareiras úmidas.
  varzea:community(28,.88,.12,.7,.1,['acaizeiro','seringueira','sumauma','heliconia']),
  // Terra firme: castanheiras emergentes, açaí-solteiro (E. precatoria, o
  // açaí da terra firme), seringueiras esparsas e cacau nativo no
  // sub-bosque. O açaí-do-pará (E. oleracea) é de várzea.
  terraFirme:community(34,.7,.05,.9,.08,['castanheira','acaiSolteiro','seringueira','cacaueiro','sumauma']),
  // Cacau cabruca (sul da Bahia, Mata Atlântica): cacaueiros sob a mata
  // raleada: jequitibás emergentes, cedros, jaqueiras (exótica comum na
  // cabruca), embaúbas e juçaras. A seringueira saiu: cacau com seringueira
  // é outro sistema (SAF plantado), não cabruca. Castanheira é amazônica.
  cabrucaCacau:community(30,.72,.2,.7,.1,['cacaueiro','jequitibaRosa','jaqueira','cedro','embauba','palmitoJucara']),
  // Guaranazal de Maués.
  guaranazal:community(2.5,.6,.3,.5,.2,['guarana'])
}
