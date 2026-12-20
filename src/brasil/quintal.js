import {profile,tree,community,species,reference} from './perfil.js'
import * as F from './formas.js'

// Contrato do módulo de bioma (ver src/brasil/LEIA-ME.md):
// profiles: id -> perfil (perfil.js); taxa: id -> nome científico;
// shapes: id -> (b,rng,h,variant,compact)=>void (construtor realista);
// communities: id -> community(...) para createBiome.
//
// Grupo "quintal e horta": hortaliças, trepadeiras em latada, plantas de vaso
// e as fruteiras de fundo de quintal. As latadas e os vasos fazem parte da
// forma (mourões, arame, caramanchão, vaso de barro).

export const profiles={
  couveManteiga:profile('quintal','Couve-manteiga','horta',.8,.5,.25,.1,4,10,0x5d8f80,0x7a9a78,false,{evergreen:true}),
  // Sem annual: na horta irrigada a alface é replantada o ano todo, e a
  // seca fresca (maio a agosto) é a melhor época; no verão ela pendoa.
  alface:profile('quintal','Alface-crespa','horta',.25,.3,.15,.08,3,8,0x9fd45a,0xb7c768,false,{evergreen:true}),
  cebolinha:profile('quintal','Cebolinha','horta',.42,.2,.1,.3,3,8,0x4f8f3a,0x8a9a55,false,{evergreen:true}),
  // blooms fica false de propósito: com blooms:true o motor só mostra fruto
  // (órgão 4) no fim do ciclo, e a pimenta pendente é o traço que identifica.
  pimentaDedoDeMoca:profile('quintal','Pimenta-dedo-de-moça','horta',.8,.7,.35,.12,4,10,0x3f7a2e,0x6a7a3a,false,{evergreen:true}),
  mamoeiro:tree('quintal','Mamoeiro','quintal',4,2.6,0x4f8f3a,0x8a9a4a,{flex:.05}),
  maracuja:profile('quintal','Maracujá','latada',1.9,3.4,1.5,.03,7,16,0x3a7a2e,0x6a8a3a,false,{woody:true,evergreen:true}),
  chuchu:profile('quintal','Chuchu','latada',1.95,3,1.4,.03,7,16,0x4f8f34,0x7a9a48,false,{woody:true,evergreen:true}),
  comigoNinguemPode:profile('quintal','Comigo-ninguém-pode','vaso',.8,.6,.3,.06,4,10,0x2f6b2c,0x5a7a3a,false,{evergreen:true}),
  espadaDeSaoJorge:profile('quintal','Espada-de-são-jorge','vaso',.8,.5,.25,.03,4,10,0x3d6b3a,0x6a7a4a,false,{evergreen:true}),
  mangueira:tree('quintal','Mangueira','quintal',10,9,0x1f4f24,0x3a5a2a)
}

export const taxa={
  couveManteiga:reference('Brassica oleracea var. acephala'),
  alface:species('Lactuca sativa'),
  cebolinha:species('Allium fistulosum'),
  pimentaDedoDeMoca:species('Capsicum baccatum'),
  mamoeiro:species('Carica papaya'),
  maracuja:species('Passiflora edulis'),
  chuchu:species('Sechium edule'),
  comigoNinguemPode:species('Dieffenbachia seguine'),
  espadaDeSaoJorge:species('Dracaena trifasciata'),
  mangueira:species('Mangifera indica')
}

// ---------------------------------------------------------------------------
// Funções locais (não dependem de formas.js além de curve/along/branch).

const tau=Math.PI*2

// Dois vetores unitários perpendiculares a n.
function frame(h,n){
  const a=Math.abs(n.y)<.9?h.vec(0,1,0):h.vec(1,0,0)
  const x=a.clone().cross(n).normalize(),y=n.clone().cross(x).normalize()
  return [x,y]
}

// Caixa rígida (mourão, travessa, arame): t=0 em todos os vértices, então o
// vento não a dobra. Faces com vértices próprios para ficar chapada.
function caixa(b,h,center,[sx,sy,sz],mat,level=0){
  const hx=sx/2,hy=sy/2,hz=sz/2
  const faces=[[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,1,0],[0,0,-1]],[[0,0,1],[0,1,0],[-1,0,0]],
    [[0,0,-1],[0,1,0],[1,0,0]],[[0,1,0],[1,0,0],[0,0,1]],[[0,-1,0],[1,0,0],[0,0,-1]]]
  const joint=h.vec(center.x,0,center.z)
  for(const [n,u,v] of faces){
    const N=h.vec(...n),U=h.vec(...u),V=h.vec(...v)
    const size=a=>Math.abs(a.x)*hx+Math.abs(a.y)*hy+Math.abs(a.z)*hz
    const c=center.clone().addScaledVector(N,size(N))
    const su=size(U),sv=size(V)
    const k=[]
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const p=c.clone().addScaledVector(U,i*su).addScaledVector(V,j*sv)
      k.push(b.point(p,N,mat,0,0,N.y>0?1.05:N.y<0?.6:.85,joint,level,-.2))
    }
    b.triangle(k[0],k[1],k[2],level);b.triangle(k[0],k[2],k[3],level)
  }
}

// Vaso de barro com borda e terra. Vértices com t=0 (não balança).
function vaso(b,h,{radius=.15,height=.24,mat,soil,sides=12}){
  const rings=[[0,radius*.7],[height*.8,radius*.98],[height*.8,radius*1.1],[height,radius*1.1],[height,radius*1.0],[height*.9,radius*.96]]
  const ids=rings.map(([y,r])=>{
    const first=b.point(h.vec(r,y,0),h.vec(1,0,0),mat,0,0,1,h.vec(),0,-.2)
    for(let i=1;i<sides;i++){
      const a=i*tau/sides
      b.point(h.vec(Math.cos(a)*r,y,Math.sin(a)*r),h.vec(Math.cos(a),0,Math.sin(a)),mat,0,0,y>height*.85?1.05:.85+.15*y/height,h.vec(),0,-.2)
    }
    return first
  })
  for(let j=1;j<ids.length;j++)for(let i=0;i<sides;i++){
    const a=ids[j-1]+i,c=ids[j-1]+(i+1)%sides,d=ids[j]+i,e=ids[j]+(i+1)%sides
    b.triangle(a,c,d,0);b.triangle(d,c,e,0)
  }
  // Terra.
  const y=height*.9,r=radius*.96
  const c=b.point(h.vec(0,y,0),h.vec(0,1,0),soil,0,0,.9,h.vec(),0,-.2)
  const k=b.point(h.vec(r,y,0),h.vec(0,1,0),soil,0,0,.8,h.vec(),0,-.2)
  for(let i=1;i<sides;i++){const a=i*tau/sides;b.point(h.vec(Math.cos(a)*r,y,Math.sin(a)*r),h.vec(0,1,0),soil,0,0,.8,h.vec(),0,-.2)}
  for(let i=0;i<sides;i++)b.triangle(c,k+i,k+(i+1)%sides,0)
  return y
}

// Fruto liso em gomos de latitude/longitude (mamão, manga, maracujá, chuchu).
// axis: eixo maior; taper > 0 alarga a parte de baixo (pera); furrows: sulcos.
function fruto(b,h,center,{r,squash=1,taper=0,axis=null,mat,level=1,birth=.6,seg=7,rings=5,furrows=0,bend=0}){
  const ax=(axis??h.vec(0,-1,0)).clone().normalize()
  const [x,y]=frame(h,ax)
  const top=b.point(center.clone().addScaledVector(ax,-r*squash),ax.clone().negate(),mat,.5,0,.9,center,level,birth)
  const ring0=[]
  for(let j=1;j<rings;j++){
    const t=j/rings,phi=t*Math.PI
    const along=-Math.cos(phi)*r*squash
    const rad=Math.sin(phi)*r*(1+taper*(t-.5))
    for(let i=0;i<seg;i++){
      const a=i*tau/seg
      const f=furrows?1-.12*Math.abs(Math.cos(a*furrows/2)):1
      const n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a))
      const p=center.clone().addScaledVector(ax,along).addScaledVector(n,rad*f).addScaledVector(x,bend*r*Math.sin(phi)*Math.sin(phi))
      const id=b.point(p,n.clone().addScaledVector(ax,-Math.cos(phi)).normalize(),mat,.5,0,.8+.3*t,center,level,birth)
      if(i===0)ring0.push(id)
    }
  }
  const bottom=b.point(center.clone().addScaledVector(ax,r*squash),ax,mat,.5,0,1.05,center,level,birth)
  const ring=j=>ring0[j]
  for(let i=0;i<seg;i++){
    const i2=(i+1)%seg
    b.triangle(top,ring(0)+i2,ring(0)+i,level)
    for(let j=1;j<rings-1;j++){
      const a=ring(j-1)+i,c=ring(j-1)+i2,d=ring(j)+i,e=ring(j)+i2
      b.triangle(a,c,d,level);b.triangle(d,c,e,level)
    }
    b.triangle(bottom,ring(rings-2)+i,ring(rings-2)+i2,level)
  }
}

// Lâmina com células de cor própria (faixas, manchas, borda colorida).
// Eixo: base + d*span*t + y*(rise*t + arch*sin(pi t)); largura por breadth(t).
// paintAt(j,i) devolve o material da célula (linha j, coluna i).
function lamina(b,h,base,az,{span,rise,arch=0,width,rows=6,cols=[-1,1],breadth=null,paintAt,level=0,birth=0,cup=.15,twist=0,
  wave=0,freq=12}){
  const d=h.direction(az),side=h.across(d)
  const shape=breadth??(t=>(.19+.81*Math.sin((.16+t*.84)*Math.PI))*(1-.82*t**5))
  const at=(t,s)=>{
    const c=h.vec(base.x+d.x*span*t,base.y+rise*t+arch*Math.sin(Math.PI*t),base.z+d.z*span*t)
    const tan=h.vec(d.x*span,rise+arch*Math.PI*Math.cos(Math.PI*t),d.z*span).normalize()
    const sd=side.clone().applyAxisAngle(tan,twist*t)
    const face=sd.clone().cross(tan).normalize()
    const w=width*.5*shape(t)
    // wave: babado da borda (alface crespa), cresce para as margens.
    const frill=wave?wave*w*Math.sin(t*freq+s*2.1)*s*s:0
    return [c.addScaledVector(sd,w*s).addScaledVector(face,cup*w*(1-s*s)+frill),face]
  }
  for(let j=0;j<rows;j++){
    const t0=j/rows,t1=(j+1)/rows
    for(let i=0;i<cols.length-1;i++){
      const mat=paintAt(j,i)
      const k=[]
      for(const [t,s] of [[t0,cols[i]],[t0,cols[i+1]],[t1,cols[i+1]],[t1,cols[i]]]){
        const [p,n]=at(t,s)
        k.push(b.point(p,n,mat,t,s,.7+.3*t,base,level,birth))
      }
      b.triangle(k[0],k[1],k[2],level);b.triangle(k[0],k[2],k[3],level)
    }
  }
}

// Flor plana de pétalas a partir do centro, virada para `normal`.
function flor(b,h,center,normal,r,count,mat,level,birth){
  const [x,y]=frame(h,normal)
  for(let i=0;i<count;i++){
    const a=i*tau/count
    b.petal(center,x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a)),normal,r,mat,level,birth,center,true)
  }
  return [x,y]
}

// Fruto alongado pendente (pimenta): pedúnculo verde e corpo afinando na ponta.
function pingente(b,h,top,{length,radius,mat,calyx,level=1,birth=.65,az=0,curl=.25}){
  const d=h.direction(az)
  const pts=[]
  for(let j=0;j<=5;j++){
    const t=j/5
    pts.push(h.vec(top.x+d.x*Math.sin(curl*t*3)*length*.25,top.y-.02-length*t,top.z+d.z*Math.sin(curl*t*3)*length*.25))
  }
  b.stalk([top,pts[0]],[radius*.25,radius*.3],calyx,level,3,birth,top)
  b.stalk(pts,[radius*.75,radius,radius*.95,radius*.8,radius*.5,radius*.08],mat,level,6,birth,top)
}

// Gavinha em espiral (maracujá, chuchu): só no nível perto.
function gavinha(b,h,rng,base,mat){
  const pts=[],az=rng()*tau,d=h.direction(az)
  for(let j=0;j<=7;j++){
    const t=j/7,a=t*tau*1.6
    pts.push(h.vec(base.x+d.x*t*.06+Math.cos(a)*.012*t,base.y+t*.04+Math.sin(a)*.012*t,base.z+d.z*t*.06+Math.sin(a+1)*.012*t))
  }
  b.stalk(pts,pts.map(()=>.0015),mat,2,3,.3,base)
}

// ---------------------------------------------------------------------------

export const shapes={
  // Caule ereto com cicatrizes das folhas já colhidas e um tufo de folhas
  // grandes, lisas e verde-azuladas só no alto (couve não forma cabeça).
  couveManteiga(b,rng,h,variant,compact){
    const stem=h.paint(0x8fa38a,0x99a088,.04,0)
    const scar=h.paint(0xcfd2b4,0xc9c6a8,.02,0)
    const leaf=h.paint(0x5a8e82,0x6a9478,.18,1)
    const pale=h.paint(0x7fa79a,0x86a68a,.2,1)
    const height=[.72,.58,.9][variant],az=rng()*tau
    const path=F.curve(h,h.vec(),az,[.06,.14,.03][variant],height,6,[.05,.12,.02][variant],rng)
    b.stalk(path,path.map((_,j)=>.024-.008*j/6),stem,0,6,-.2)
    // Cicatrizes: tocos curtos dos pecíolos colhidos, em espiral.
    if(!compact)for(let k=0;k<12;k++){
      const t=.1+.5*k/12,p=F.along(path,t),a=k*2.39996
      const q=p.clone().add(h.vec(Math.cos(a)*.03,-.012,Math.sin(a)*.03))
      b.stalk([p,q],[.009,.006],scar,1,4,-.2,p)
    }
    const rib=h.paint(0xd6e2c6,0xcfd8b8,.15,1)
    // Tufo: folhas da metade de cima do caule, as de baixo mais abertas e
    // caídas, as do miolo eretas. Lâmina oval larga, nervura central clara.
    const n=compact?9:[16,13,19][variant]
    const round=t=>(.35+.65*Math.sin(Math.PI*Math.min(1,.12+t*.88)))*(1-.5*t**6)
    for(let i=0;i<n;i++){
      const f=i/n,a=i*2.39996+rng()*.3
      const p=F.along(path,.6+.4*f)
      const L=(.4-.16*f)*(.9+.2*rng())
      const tilt=1.45-.95*f
      const pet=F.curve(h,p,a,tilt-.25,.07+.06*(1-f),2,.1,rng)
      b.stalk(pet,[.009,.008,.007],stem,0,3,-.1+.05*f)
      const start=pet[pet.length-1]
      const span=L*Math.sin(tilt),rise=L*Math.cos(tilt)-.08*(1-f)
      const mat=f>.75?pale:leaf
      lamina(b,h,start,a,{span,rise,arch:L*.14,width:L*.78,rows:compact?3:6,cols:compact?[-1,1]:[-1,-.07,.07,1],
        breadth:round,cup:.28,wave:compact?0:.12,freq:9,level:i<n*.7?0:1,birth:-.1+.1*f,
        paintAt:(j,k)=>k===1?rib:mat})
    }
  },

  // Roseta aberta e baixa de folhas crespas verde-claras; miolo mais claro.
  alface(b,rng,h,variant,compact){
    const outer=h.paint(0xb0e868,0xb8df6a,.3,1)
    const mid=h.paint(0xc6f07c,0xc8e880,.3,1)
    const heart=h.paint(0xe2f8b4,0xdff0a8,.32,1)
    const size=[1,.85,1.15][variant]
    const rings=[
      {n:compact?6:[9,8,10][variant],span:.16,rise:.04,arch:.05,width:.17,mat:outer,level:0},
      {n:compact?4:7,span:.1,rise:.11,arch:.04,width:.15,mat:mid,level:compact?0:1},
      {n:compact?0:5,span:.035,rise:.13,arch:.02,width:.11,mat:heart,level:1}
    ]
    // Folha obovada (alarga para a ponta) com borda em babado.
    const obovate=t=>.3+.7*Math.sin(Math.PI*Math.min(1,.15+t*.8))
    for(const [r,ring] of rings.entries())for(let i=0;i<ring.n;i++){
      const az=i*tau/ring.n+r*.55+rng()*.3,k=size*(.85+.3*rng())
      lamina(b,h,h.vec(0,r*.012,0),az,{span:ring.span*k,rise:ring.rise*k,arch:ring.arch*k,width:ring.width*k,
        rows:compact?3:6,cols:compact?[-1,1]:[-1,-.5,0,.5,1],breadth:obovate,cup:.35,wave:compact?.2:.55,freq:17+4*rng(),
        level:ring.level,birth:-.1+r*.06,paintAt:()=>ring.mat})
    }
  },

  // Tufo de folhas tubulares ocas, eretas e levemente abertas; base branca.
  cebolinha(b,rng,h,variant,compact){
    const leaf=h.paint(0x4c8e3a,0x6f9a48,.25,1)
    const white=h.paint(0xe4e9cc,0xdcdcb8,.2,0)
    const flower=h.paint(0xe9ead2,0xd8d6b0,.3,3)
    const height=[.42,.34,.48][variant]
    const count=compact?10:[22,16,28][variant]
    for(let i=0;i<count;i++){
      const az=rng()*tau,r=.025*rng(),base=h.vec(Math.cos(az)*r,0,Math.sin(az)*r)
      const len=height*(.65+.4*rng())
      b.stalk([base,base.clone().add(h.vec(0,.05,0))],[.007,.0065],white,i%2?1:0,4,-.2)
      const path=F.curve(h,base.clone().add(h.vec(0,.045,0)),az,.06+.28*rng(),len,4,.35*rng(),rng)
      b.stalk(path,[.0058,.0055,.005,.004,.0008],leaf,i%3===2?1:0,compact?3:5,-.15+.1*rng())
    }
    // Escapo com umbela branca (no tufo mais velho).
    if(!compact&&variant!==1){
      for(let k=0;k<(variant===2?2:1);k++){
        const az=rng()*tau,top=h.vec(Math.cos(az)*.03,height*1.05,Math.sin(az)*.03)
        b.stalk([h.vec(),top],[.0065,.006],leaf,1,5,.4)
        fruto(b,h,top.clone().add(h.vec(0,.02,0)),{r:.022,squash:1,mat:flower,level:1,birth:.5,seg:6,rings:4})
      }
    }
  },

  // Arbusto ramificado em forquilha, folhas lanceoladas e pimentas compridas
  // vermelhas pendentes (algumas ainda verdes).
  pimentaDedoDeMoca(b,rng,h,variant,compact){
    const stem=h.paint(0x5d7a3a,0x6d6a45,.05,0)
    const leaf=h.paint(0x3f7a2e,0x52803a,.25,1)
    const red=h.paint(0xd2281c,0xc21e16,.12,4)
    const green=h.paint(0x4f8f2e,0xb8261c,.12,4)
    const calyx=h.paint(0x5a8a30,0x5a7a30,.1,0)
    const white=h.paint(0xf3f1e2,0xeeeadb,.3,3)
    const height=[.8,.66,.95][variant]
    const main=F.curve(h,h.vec(),rng()*tau,.05,height*.2,3,0,rng)
    b.stalk(main,[.014,.012,.011,.01],stem,0,5,-.2)
    const fork=main[main.length-1],tips=[]
    const primaries=[3,3,4][variant]
    for(let i=0;i<primaries;i++){
      const az=i*tau/primaries+rng()*.6
      const p=F.branch(b,h,rng,fork,az,.45+.3*rng(),height*.42,.008,stem,0,.25)
      for(let k=0;k<3;k++){
        const az2=az+[-.9,.9,.1][k]+(rng()-.5)*.3
        const s=F.branch(b,h,rng,F.along(p,.35+.25*k),az2,.55+.35*rng(),height*(.26+.08*rng()),.005,stem,k===2?1:0,.4)
        tips.push(s)
      }
      tips.push(p)
    }
    // Folhagem densa: pares de folhas ovais caídas ao longo de cada ramo.
    for(const [i,path] of tips.entries()){
      const stops=compact?[.5,1]:[.25,.4,.55,.7,.85,1]
      for(const [m,t] of stops.entries()){
        const p=F.along(path,t),d=F.tangent(path,t),az=Math.atan2(d.z,d.x)
        for(const s of [-1,1]){
          const big=compact||m%2===0
          const L=(big?.1:.075)*(.85+.3*rng())
          b.blade(p,az+s*(.6+1.2*rng()),L,-L*.25,L*.12,L*.45,leaf,big?0:1,3,0,true,.12)
        }
      }
      if(compact&&i%2)continue
      const nFruit=i%3===0?3:2
      for(let f=0;f<nFruit;f++){
        const p=F.along(path,.45+.45*rng()).add(h.vec((rng()-.5)*.04,-.01,(rng()-.5)*.04))
        pingente(b,h,p,{length:.1+.04*rng(),radius:.0085,mat:rng()<.75?red:green,calyx,level:i%2?1:0,
          az:rng()*tau,curl:.2+.3*rng(),birth:.62})
      }
      if(!compact&&rng()<.5){
        const p=F.along(path,.92).add(h.vec(0,-.015,0))
        flor(b,h,p,h.vec(rng()-.5,-.6,rng()-.5).normalize(),.012,5,white,2,.5)
      }
    }
  },

  // Tronco único, sem galhos, marcado de cicatrizes; coroa de folhas
  // palmadas de pecíolo longo só no topo; mamões colados ao tronco.
  mamoeiro(b,rng,h,variant,compact){
    const bark=h.paint(0x9a9c80,0x8f9174,.02,0)
    const scar=h.paint(0x6f7058,0x6a6a52,.02,0)
    const petiole=h.paint(0xa8c56e,0xb0b870,.08,0)
    const leaf=h.paint(0x4c8c38,0x5f9040,.22,1)
    const old=h.paint(0x8aa040,0xb8a040,.22,1)
    const fruit=h.paint(0x5f9a3a,0x8aa83a,.08,4)
    const ripe=h.paint(0xe8a23a,0xf09a30,.08,4)
    const height=[4,3.3,4.7][variant]
    const trunkH=height*.84
    const path=F.trunk(b,h,rng,{height:trunkH,radius:.13,top:.075,lean:[.02,.06,.01][variant],mat:bark,sides:9,segments:8,wobble:.008})
    const top=path[path.length-1]
    // Cicatrizes foliares em espiral (marcas triangulares do tronco).
    if(!compact)for(let k=0;k<34;k++){
      const t=.08+.8*k/34,p=F.along(path,t),a=k*2.39996
      const r=.13+(.075-.13)*t+.004
      const c=p.clone().add(h.vec(Math.cos(a)*r,0,Math.sin(a)*r))
      b.petal(c,h.vec(0,1,0),h.vec(Math.cos(a),0,Math.sin(a)),.035,scar,1,-.2,c,true)
    }
    // Ápice curto acima da coroa.
    b.stalk([top,top.clone().add(h.vec(0,height*.05,0))],[.07,.03],petiole,0,6,-.2)
    const n=compact?10:[17,14,20][variant]
    for(let i=0;i<n;i++){
      const f=i/n,a=i*2.39996+rng()*.25
      const p=top.clone().add(h.vec(0,-.25*(1-f)+height*.04*f,0))
      const tilt=.35+1.05*(1-f)+rng()*.15
      const len=height*.18*(.85+.3*rng())
      const pet=F.curve(h,p,a,tilt,len,4,.35*(1-f)+.1,rng)
      b.stalk(pet,pet.map((_,j)=>.015-.006*j/4),petiole,0,4,-.2)
      const tip=pet[pet.length-1],dr=F.tangent(pet,1)
      const azL=Math.atan2(dr.z,dr.x),droop=Math.max(-.12,dr.y*.25)-.02
      const mat=f<.15&&!compact?old:leaf
      // Lâmina palmada: 7 lobos recortados em leque.
      for(let k=-3;k<=3;k++){
        const L=.6*(1-.1*Math.abs(k))*(.9+.2*rng())
        b.blade(tip,azL+k*.45,L,L*droop+.02*Math.abs(k),L*.06,.27*(1-.08*Math.abs(k)),mat,Math.abs(k)<2||k%2===0?0:1,5,-.1,true,.1,true)
      }
    }
    // Mamões agrupados em volta do tronco logo abaixo da coroa.
    const fruits=compact?5:[11,7,14][variant]
    for(let k=0;k<fruits;k++){
      const t=k/fruits,a=k*2.39996+rng()*.4
      const y=top.y-.22-.55*t
      const pa=F.along(path,y/trunkH)
      const rr=.075+.065*(1-.3*t)
      const c=h.vec(pa.x+Math.cos(a)*(.095+rr*.8),y,pa.z+Math.sin(a)*(.095+rr*.8))
      // Os de baixo amadurecem primeiro (amarelo-alaranjado).
      fruto(b,h,c,{r:rr,squash:1.5,taper:.15,axis:h.vec(Math.cos(a)*.25,-1,Math.sin(a)*.25),mat:t>.7&&k%2?ripe:fruit,level:0,birth:.6,seg:compact?5:8,rings:compact?4:6})
    }
  },

  // Espaldeira: dois mourões e um arame no alto; o ramo sobe, corre no arame
  // e solta cortinas com folhas trilobadas, gavinhas, flores e frutos.
  maracuja(b,rng,h,variant,compact){
    const post=h.paint(0x7a5a3a,0x6e5236,.02,0)
    const wire=h.paint(0x9a9a98,0x9a9a98,.02,0)
    const stem=h.paint(0x5a7a38,0x6a7040,.05,0)
    const leaf=h.paint(0x3a7a2e,0x4a8030,.2,1)
    const tendril=h.paint(0x8ab04a,0x8aa04a,.1,0)
    const petal=h.paint(0xf6f4ec,0xf2eee2,.3,3)
    const purple=h.paint(0x5e2386,0x5e2386,.25,3)
    const center=h.paint(0xd8e090,0xd8d890,.2,3)
    const fruit=variant===2?h.paint(0x5a7a3a,0x5c2246,.08,4):h.paint(0x7aa03a,0xeac42a,.08,4)
    const W=[1.3,1.1,1.5][variant],H=[1.9,1.8,1.98][variant]
    const wireY=H-.06
    for(const s of [-1,1])caixa(b,h,h.vec(s*W,H/2,0),[.09,H,.09],post,0)
    caixa(b,h,h.vec(0,wireY,0),[2*W+.1,.01,.01],wire,0)
    if(variant===2)caixa(b,h,h.vec(0,1.2,0),[2*W+.1,.01,.01],wire,1)
    // Ramo principal até o arame.
    const up=[]
    for(let j=0;j<=6;j++){const t=j/6;up.push(h.vec(Math.sin(t*7)*.05*t,wireY*t,Math.cos(t*5)*.03*t))}
    b.stalk(up,up.map((_,j)=>.013-.005*j/6),stem,0,5,-.2)
    const nodes=[]
    const seg=16
    for(const s of [-1,1]){
      const run=[]
      for(let j=0;j<=seg;j++){const t=j/seg;run.push(h.vec(s*t*(W-.06),wireY+.015+Math.sin(t*9)*.015,Math.sin(t*11+s)*.03))}
      b.stalk(run,run.map(()=>.007),stem,0,4,-.15)
      for(let j=1;j<=seg;j++)nodes.push(run[j])
    }
    // Cortinas pendentes: a massa verde da espaldeira.
    const curtains=[]
    for(const [k,p] of nodes.entries()){
      if(compact&&k%3)continue
      const len=.4+.6*rng(),sw=(rng()-.5)*.15
      const c=[]
      for(let j=0;j<=4;j++){const t=j/4;c.push(h.vec(p.x+sw*t+Math.sin(t*4+k)*.04,p.y-len*t,p.z+(rng()-.5)*.08*t+.05*Math.sin(t*3+k)))}
      b.stalk(c,c.map(()=>.004),stem,k%2?1:0,3,-.1)
      curtains.push(c)
    }
    // Folha trilobada pendente, face virada para a frente ou para trás.
    const trilobada=(p,az,level,size=1,hang=.8)=>{
      const L=.14*size
      for(const [o,s] of [[0,1],[-.7,.8],[.7,.8]])
        b.blade(p,az+o,L*s*(1-hang*.6),-L*s*hang,L*.1,.085*size,leaf,level,3,0,true,.12)
    }
    for(const [k,p] of nodes.entries())for(let m=0;m<(compact?1:2);m++){
      trilobada(p.clone().add(h.vec((rng()-.5)*.08,0,0)),(m?1:-1)*Math.PI/2+(rng()-.5)*.8,0,1.1,.3)
    }
    for(const [k,c] of curtains.entries()){
      const len=c[0].y-c[c.length-1].y
      const per=compact?3:Math.max(3,Math.round(len/.06))
      for(let m=0;m<per;m++){
        const t=.08+.9*m/per,p=F.along(c,t)
        const az=(m%2?Math.PI/2:-Math.PI/2)+(rng()-.5)*.9
        trilobada(p,az,compact||m%3!==2?0:1,.9+.3*rng(),.55+.4*rng())
        if(!compact&&rng()<.35)gavinha(b,h,rng,p,tendril)
      }
      // Flor roxa e branca de corona franjada, virada para fora.
      if(!compact&&k%3===1){
        const p=F.along(c,.55).add(h.vec(0,0,k%2?.05:-.05))
        const n=h.vec((rng()-.5)*.3,-.15,k%2?1:-1).normalize()
        const [x,y]=flor(b,h,p,n,.04,10,petal,1,.45)
        for(let i=0;i<20;i++){
          const a=i*tau/20,d=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a))
          const q=p.clone().addScaledVector(n,.006)
          b.thread(q,q.clone().addScaledVector(d,.022),.004,a,purple,1,.45)
          b.thread(q.clone().addScaledVector(d,.022),q.clone().addScaledVector(d,.034).addScaledVector(n,.002),.003,a,petal,2,.45)
        }
        fruto(b,h,p.clone().addScaledVector(n,.012),{r:.008,squash:1,mat:center,level:1,birth:.45,seg:5,rings:3})
      }
    }
    // Frutos pendentes.
    const nf=compact?3:[6,5,8][variant]
    for(let f=0;f<nf;f++){
      const c=curtains[(f*3+1)%curtains.length],p=F.along(c,.3+.5*rng())
      const q=p.clone().add(h.vec(0,-.06,0))
      b.stalk([p,q],[.002,.002],stem,1,3,.6)
      fruto(b,h,q.clone().add(h.vec(0,-.045,0)),{r:.04,squash:1.15,mat:fruit,level:0,birth:.62,seg:compact?5:8,rings:compact?4:6})
    }
  },

  // Caramanchão de quatro mourões coberto pela rama do chuchu; folhas grandes
  // angulosas por cima e chuchus verde-claros, enrugados, pendurados.
  chuchu(b,rng,h,variant,compact){
    const post=h.paint(0x7c5c3c,0x6e5236,.02,0)
    const wire=h.paint(0x9a9a98,0x9a9a98,.02,0)
    const stem=h.paint(0x6a8a3a,0x6a8040,.05,0)
    const leaf=h.paint(0x4c8c34,0x5a9040,.2,1)
    const young=h.paint(0x7ab04a,0x7aa848,.22,1)
    const tendril=h.paint(0x9ab85a,0x8aa04a,.1,0)
    const fruit=h.paint(0xb8d880,0xb0d27a,.1,4)
    const S=[1,.85,1.2][variant],H=[1.95,1.85,2.02][variant]
    for(const x of [-1,1])for(const z of [-1,1])caixa(b,h,h.vec(x*S,H/2,z*S),[.08,H,.08],post,0)
    for(const s of [-1,1]){
      caixa(b,h,h.vec(0,H-.03,s*S),[2*S+.08,.06,.06],post,0)
      caixa(b,h,h.vec(s*S,H-.03,0),[.06,.06,2*S+.08],post,0)
    }
    for(const k of [-.5,0,.5]){
      caixa(b,h,h.vec(k*S,H,0),[.01,.01,2*S],wire,1)
      caixa(b,h,h.vec(0,H,k*S),[2*S,.01,.01],wire,1)
    }
    // Rama sobe pelo centro e se espalha sobre o caramanchão.
    const up=[]
    for(let j=0;j<=6;j++){const t=j/6;up.push(h.vec(Math.sin(t*6)*.05*t,H*t,Math.cos(t*7)*.05*t))}
    b.stalk(up,up.map((_,j)=>.016-.006*j/6),stem,0,5,-.2)
    const vines=compact?4:7
    for(let v=0;v<vines;v++){
      const az=v*tau/vines+rng()*.4,len=S*(1.1+.3*rng()),pts=[]
      for(let j=0;j<=5;j++){const t=j/5;pts.push(h.vec(Math.cos(az+t*.6)*len*t,H+.02+.02*Math.sin(t*7),Math.sin(az+t*.6)*len*t))}
      b.stalk(pts,pts.map(()=>.006),stem,1,3,-.1)
      if(!compact)for(let j=1;j<5;j++)gavinha(b,h,rng,pts[j],tendril)
    }
    // Folhas sobre o teto, mais densas no centro, algumas pendendo na borda.
    // Manto de folhas em camadas sobre o teto (0 a 25 cm de espessura).
    const n=compact?110:Math.round([240,190,300][variant])
    for(let i=0;i<n;i++){
      const u=(rng()*2-1)*(S+.1),w=(rng()*2-1)*(S+.1)
      const p=h.vec(u,H-.02+rng()*.25*(1-.5*Math.max(Math.abs(u),Math.abs(w))/S),w)
      const L=(compact?.26:.2)+.06*rng()
      const az=rng()*tau
      b.blade(p,az,L,(rng()-.6)*L*.6,L*.15,L*1.05,i%9===0?young:leaf,compact||i%3!==2?0:1,4,-.05,true,.15,true)
    }
    // Franja: ramas que transbordam pelas bordas e caem com folhas.
    const perSide=compact?3:Math.round(S*7)
    for(const [ax,sg] of [[0,1],[0,-1],[1,1],[1,-1]])for(let k=0;k<perSide;k++){
      const s=((k+.5)/perSide*2-1)*S
      const top=ax?h.vec(sg*(S+.04),H+.02,s):h.vec(s,H+.02,sg*(S+.04))
      const out=ax?h.vec(sg,0,0):h.vec(0,0,sg)
      const len=.25+.45*rng(),c=[]
      for(let j=0;j<=3;j++){const t=j/3;c.push(top.clone().addScaledVector(out,.06*Math.sin(t*2)).add(h.vec(0,-len*t,0)))}
      b.stalk(c,c.map(()=>.004),stem,1,3,-.1)
      const azOut=Math.atan2(out.z,out.x)
      for(let m=0;m<(compact?2:4);m++){
        const L=.18+.05*rng()
        b.blade(F.along(c,.1+.8*m/4),azOut+(rng()-.5)*1.2,L*.45,-L*.85,L*.1,L*1.0,leaf,compact||m%2?0:1,4,-.05,true,.15,true)
      }
    }
    // Chuchus pendurados sob o teto.
    const nf=compact?4:[13,10,16][variant]
    for(let f=0;f<nf;f++){
      const a=f*2.39996,r=S*(.25+.6*Math.sqrt((f+.5)/nf))
      const top=h.vec(Math.cos(a)*r,H-.02,Math.sin(a)*r)
      const len=.12+.2*rng()
      const q=top.clone().add(h.vec(0,-len,0))
      b.stalk([top,q],[.004,.004],stem,1,3,.55)
      fruto(b,h,q.clone().add(h.vec(0,-.075,0)),{r:.058,squash:1.3,taper:.4,mat:fruit,level:f%2?1:0,birth:.6,
        seg:compact?5:10,rings:compact?4:6,furrows:compact?0:5,axis:h.vec((rng()-.5)*.4,-1,(rng()-.5)*.4)})
    }
  },

  // Canas verdes e grossas num vaso de barro, folhas grandes ovais de pecíolo
  // embainhante, verde-escuras com o centro manchado de creme.
  comigoNinguemPode(b,rng,h,variant,compact){
    const clay=h.paint(0xb55e36,0xae5a34,.02,0)
    const soil=h.paint(0x4a3524,0x4a3524,.02,0)
    const cane=h.paint(0x7a9a5a,0x7a9058,.05,0)
    const ring=h.paint(0xc8d0a8,0xc0c49c,.05,0)
    const dark=h.paint(0x2c6a2c,0x3a6a30,.2,1)
    const cream=h.paint(0xe6ebbf,0xdfe0b0,.25,1)
    const mid=h.paint(0x9cc276,0x9ab870,.22,1)
    const potted=variant!==2
    const ground=potted?vaso(b,h,{radius:.16,height:.26,mat:clay,soil}):0
    const canes=compact?2:[3,2,4][variant]
    for(let c=0;c<canes;c++){
      const az=c*tau/canes+rng()*.6,off=.05*(c?1:.2)
      const base=h.vec(Math.cos(az)*off,ground,Math.sin(az)*off)
      const hgt=[.38,.3,.5][variant]*(.6+.5*rng())*(c?1:1.15)
      const path=F.curve(h,base,az,.12+.12*rng(),hgt,4,.1,rng)
      b.stalk(path,path.map((_,j)=>.02-.004*j/4),cane,0,6,-.2)
      if(!compact)for(let k=1;k<5;k++){
        const p=F.along(path,k/5.5)
        b.stalk([p,p.clone().add(h.vec(0,.005,0))],[.0215,.0215],ring,2,6,-.2,p)
      }
      const leaves=compact?4:[7,6,8][variant]
      for(let i=0;i<leaves;i++){
        const f=i/leaves,a=i*2.39996+c+rng()*.3
        const tilt=1.05-.6*f
        const p=F.along(path,.5+.5*f)
        const pet=F.curve(h,p,a,tilt-.3,.09+.05*(1-f),2,.15,rng)
        b.stalk(pet,[.011,.009,.007],cane,0,4,-.1)
        const L=(.36-.08*f)*(.9+.2*rng())
        const span=L*Math.sin(tilt+.2),rise=L*Math.cos(tilt+.2)-.06
        const seed=rng()*100
        // Manchas: miolo creme ao longo da nervura, flancos verde-claros com
        // salpicos creme e margem verde-escura.
        const hash=(j,k)=>{const x=Math.sin(j*12.99+k*78.23+seed)*43758.5;return x-Math.floor(x)}
        lamina(b,h,pet[pet.length-1],a,{span,rise,arch:L*.12,width:L*.6,rows:compact?3:7,cols:compact?[-1,1]:[-1,-.6,-.22,.22,.6,1],
          level:i<leaves*.7?0:1,birth:-.1,cup:.14,
          breadth:t=>(.3+.7*Math.sin(Math.PI*Math.min(1,.08+t*.9)))*(1-.6*t**4),
          paintAt:(j,k)=>{
            if(compact)return dark
            if(j===6)return dark
            const r=hash(j,k)
            if(k===2)return j<5?cream:mid
            if(k===1||k===3)return r>.45?cream:r>.15?mid:dark
            return r>.85?mid:dark
          }})
      }
    }
  },

  // Folhas eretas, rígidas, em espada; faixas transversais verde-escuro e
  // verde-claro e borda amarela. Variantes 0 e 1 em vaso, 2 em touceira.
  espadaDeSaoJorge(b,rng,h,variant,compact){
    const clay=h.paint(0xb55e36,0xae5a34,.02,0)
    const soil=h.paint(0x4a3524,0x4a3524,.02,0)
    const darkM=h.paint(0x2c5233,0x34563a,.1,9)
    const lightM=h.paint(0x97ad8a,0x98a888,.1,9)
    const yellow=h.paint(0xd9cf5a,0xd2c656,.15,9)
    const potted=variant!==2
    const ground=potted?vaso(b,h,{radius:[.13,.15,0][variant],height:[.22,.24,0][variant],mat:clay,soil}):0
    const count=compact?6:[9,7,13][variant]
    const tall=[.62,.55,.75][variant]
    const breadth=t=>(t<.12?.65+.35*t/.12:1)*(t>.7?Math.pow((1-t)/.3,.8):1)
    for(let i=0;i<count;i++){
      const az=i*2.39996+rng()*.4,spot=potted?.06:.18
      const base=h.vec(Math.cos(az)*spot*Math.sqrt(rng()),ground-.01,Math.sin(az)*spot*Math.sqrt(rng()))
      const L=tall*(.7+.45*rng())*(i<3?1.1:1)
      const lean=.06+.18*rng()
      const bands=compact?3:18
      const phase=rng()*5
      lamina(b,h,base,az,{span:L*Math.sin(lean),rise:L*Math.cos(lean),arch:-L*.03,width:[.075,.065,.07][variant],
        rows:bands,cols:compact?[-1,1]:[-1,-.82,.82,1],breadth,level:i%3===2?1:0,birth:-.15,cup:.25,twist:(rng()-.5)*.8,
        paintAt:(j,k)=>{
          if(compact)return darkM
          if(k!==1)return yellow
          return (j+Math.floor(Math.sin(j*1.7+phase)*1.4))%2?lightM:darkM
        }})
    }
  },

  // Árvore de quintal: tronco grosso e curto, copa muito densa, arredondada
  // e verde-escura; brotações avermelhadas e mangas em cachos de pedúnculo longo.
  mangueira(b,rng,h,variant,compact){
    const bark=h.paint(0x4a3d30,0x4a3d30,.02,0)
    const leaf=h.paint(0x1f4f24,0x2a5a2a,.15,1)
    const shade=h.paint(0x2a5e2c,0x356432,.15,1)
    const flush=h.paint(0x8e3a28,0x7a4a2a,.3,1)
    const fruit=h.paint(0x6a9a3a,0xe8a02a,.08,4)
    const blush=h.paint(0x8a9a3a,0xd8582a,.08,4)
    const stalkM=h.paint(0x5a6a30,0x5a5a30,.05,0)
    const H=[10,8.6,11][variant]
    const trunkH=H*[.22,.25,.2][variant]
    const path=F.trunk(b,h,rng,{height:trunkH,radius:.4,top:.3,lean:.04,mat:bark,sides:9,segments:5,flare:.4,wobble:.03})
    const top=path[path.length-1]
    const base=trunkH+.6,R=H*[.52,.5,.55][variant],Ry=(H-base)/2
    const C=h.vec(top.x,base+Ry,top.z)
    // Pernadas grossas abrindo a copa.
    const scaffold=compact?4:6
    for(let i=0;i<scaffold;i++){
      const az=i*tau/scaffold+rng()*.4
      const p=F.branch(b,h,rng,top,az,.55+.3*rng(),H*.32,.17,bark,0,.3)
      if(!compact)for(let k=0;k<2;k++)F.branch(b,h,rng,F.along(p,.5+.3*k),az+(k?.6:-.6),.8,H*.2,.07,bark,1,.3)
    }
    // Copa fechada: tufos na casca de um elipsoide de base achatada. As
    // folhas deitam na superfície (tangentes), formando uma pele contínua;
    // uma segunda casca interna, mais escura, tapa os vãos.
    const fruitSpots=[]
    const shell=(N,scale,levels,mat0,inner)=>{
      for(let i=0;i<N;i++){
        const y=1-2*(i+.5)/N
        const r=Math.sqrt(1-y*y),a=i*2.39996+(inner?1.3:0)
        const k=scale*(.9+.12*rng())
        const nrm=h.vec(Math.cos(a)*r,y,Math.sin(a)*r)
        const flat=y<-.45
        const p=h.vec(C.x+nrm.x*R*k*(flat?.92:1),C.y+(flat?-.45*Ry+(y+.45)*Ry*.35:y*Ry*k),C.z+nrm.z*R*k*(flat?.92:1))
        const level=levels(i)
        const isFlush=!inner&&y>.3&&rng()<.14
        const mat=isFlush?flush:inner||y<-.25?shade:mat0
        const big=level===0
        const count=big?6:8
        const L=big?(compact?1.9:1.3):.32,Wd=big?(compact?.85:.55):.08
        const [tx,ty]=frame(h,nrm)
        for(let m=0;m<count;m++){
          const th=m*tau/count+rng()*.8
          const v=tx.clone().multiplyScalar(Math.cos(th)).addScaledVector(ty,Math.sin(th)).addScaledVector(nrm,isFlush?-.6:.2).normalize()
          const len=L*(.8+.4*rng())
          b.blade(p,Math.atan2(v.z,v.x),len*Math.hypot(v.x,v.z),len*v.y,len*.06,Wd*(.85+.3*rng()),mat,level,big?2:3,0,true,.1)
        }
        if(!inner&&y<.15&&y>-.7)fruitSpots.push(p.clone().addScaledVector(nrm,.7))
      }
    }
    shell(compact?40:70,.72,()=>0,shade,true)
    shell(compact?110:[300,250,340][variant],1,i=>compact?0:i%3===2?(i%2?2:1):0,leaf,false)
    // Mangas em cachos pendentes de pedúnculo longo.
    const groups=compact?4:[12,9,15][variant]
    for(let g=0;g<groups&&fruitSpots.length;g++){
      const p=fruitSpots[Math.floor(rng()*fruitSpots.length)]
      const len=.55+.45*rng()
      const end=p.clone().add(h.vec((rng()-.5)*.1,-len,(rng()-.5)*.1))
      b.stalk([p,end],[.006,.005],stalkM,1,3,.55)
      const n=2+Math.floor(rng()*3)
      for(let f=0;f<n;f++){
        const a=f*tau/n+rng(),d=h.direction(a)
        const q=end.clone().add(h.vec(d.x*.07,-.02,d.z*.07))
        const c=q.clone().add(h.vec(d.x*.03,-.1,d.z*.03))
        b.stalk([end,q],[.003,.003],stalkM,1,3,.6)
        fruto(b,h,c,{r:.065,squash:1.4,bend:.25,axis:h.vec(d.x*.3,-1,d.z*.3),mat:f%2?blush:fruit,level:compact?0:1,birth:.62,
          seg:compact?5:7,rings:compact?4:5})
      }
    }
  }
}

export const communities={
  // Canteiro de horta caseira: couve, alface, cebolinha e pé de pimenta.
  hortaCaseira:community(.55,.62,.16,.55,.06,['alface','cebolinha','couveManteiga','pimentaDedoDeMoca']),
  // Fundo de quintal: mangueira, mamoeiros e uns vasos e canteiros perto.
  quintalBrasileiro:community(4.5,.5,.12,.6,.2,['mangueira','mamoeiro','pimentaDedoDeMoca','couveManteiga','espadaDeSaoJorge']),
  // Latadas de trepadeiras de fruto.
  latada:community(1.9,.58,.1,.6,.14,['maracuja','chuchu']),
  // Vasos de varanda e entrada de casa.
  vasos:community(.8,.45,.03,.6,.03,['comigoNinguemPode','espadaDeSaoJorge'])
}
