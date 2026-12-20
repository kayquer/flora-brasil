import {BufferGeometry,Float32BufferAttribute,Vector3,Color} from 'three'

// Construtor low poly: triângulos soltos (sem índice), normal por face e cor
// por face com leve variação. O resultado tem faces chapadas em qualquer
// material e exporta limpo para GLB. Coordenadas em metros, raiz na origem.

const tau=Math.PI*2
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)

export function lowBuilder(rng=Math.random){
  const positions=[],colors=[],ab=vec(),ac=vec(),n=vec()
  const tmp=new Color()
  function tone(color,jitter){
    tmp.set(color)
    if(jitter){
      const k=1+(rng()-.5)*jitter
      tmp.r=Math.min(1,tmp.r*k);tmp.g=Math.min(1,tmp.g*k);tmp.b=Math.min(1,tmp.b*k)
    }
    return tmp
  }
  // Um triângulo. `jitter` varia o brilho da face (0 = cor exata).
  function tri(a,b,c,color,jitter=.12){
    const t=tone(color,jitter)
    for(const p of [a,b,c]){positions.push(p.x,p.y,p.z);colors.push(t.r,t.g,t.b)}
  }
  function quad(a,b,c,d,color,jitter=.12){
    const t=tone(color,jitter),r=t.r,g=t.g,bl=t.b
    for(const p of [a,b,c,a,c,d]){positions.push(p.x,p.y,p.z);colors.push(r,g,bl)}
  }
  // Base ortonormal perpendicular a `dir`.
  function frame(dir){
    const x=Math.abs(dir.y)<.95?vec(0,1,0).cross(dir).normalize():vec(1,0,0).cross(dir).normalize()
    const y=vec().crossVectors(dir,x).normalize()
    return [x,y]
  }
  // Tubo facetado ao longo de um caminho. radii[j] por anel. Cor por anel
  // (array) ou única. cap fecha o topo com um leque.
  function prism(path,radii,sides,color,{cap=true,bottom=false,twist=0,jitter=.1}={}){
    const rings=path.map((p,j)=>{
      const dir=path[Math.min(j+1,path.length-1)].clone().sub(path[Math.max(0,j-1)]).normalize()
      const [x,y]=frame(dir)
      return Array.from({length:sides},(_,i)=>{
        const a=i*tau/sides+twist*j
        return p.clone().addScaledVector(x,Math.cos(a)*radii[j]).addScaledVector(y,Math.sin(a)*radii[j])
      })
    })
    const col=j=>Array.isArray(color)?color[Math.min(j,color.length-1)]:color
    for(let j=1;j<rings.length;j++)for(let i=0;i<sides;i++){
      const a=rings[j-1][i],b=rings[j-1][(i+1)%sides],c=rings[j][(i+1)%sides],d=rings[j][i]
      quad(a,b,c,d,col(j),jitter)
    }
    if(cap){
      const top=path[path.length-1],last=rings[rings.length-1]
      for(let i=0;i<sides;i++)tri(last[i],last[(i+1)%sides],top,col(rings.length),jitter)
    }
    if(bottom){
      const first=rings[0]
      for(let i=0;i<sides;i++)tri(first[(i+1)%sides],first[i],path[0],col(0),jitter)
    }
    return rings
  }
  function cone(base,apex,radius,sides,color,opts){
    return prism([base,apex],[radius,0],sides,color,{cap:false,...opts})
  }
  // Bolota facetada: icosaedro (detail 0) ou subdividido uma vez (detail 1),
  // com deslocamento aleatório para parecer copa ou fruto.
  function blob(center,radius,color,{squash=1,stretch=1,detail=0,jitter=.12,rough=.18,dir=null}={}){
    const t=(1+Math.sqrt(5))/2
    let verts=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]]
      .map(v=>vec(...v).normalize())
    let faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
      [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]
    if(detail){
      const mid=new Map(),f2=[]
      const m=(a,b)=>{
        const k=a<b?a+'_'+b:b+'_'+a
        if(!mid.has(k)){verts.push(verts[a].clone().add(verts[b]).normalize());mid.set(k,verts.length-1)}
        return mid.get(k)
      }
      for(const [a,b,c] of faces){const ab=m(a,b),bc=m(b,c),ca=m(c,a);f2.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca])}
      faces=f2
    }
    const pts=verts.map(v=>{
      const r=radius*(1+(rng()-.5)*rough)
      return vec(v.x*r*stretch,v.y*r*squash,v.z*r*stretch)
    })
    if(dir){
      // Alinha o eixo Y da bolota a `dir` (frutos pendurados, vagens).
      const q=new Vector3(0,1,0),axis=q.clone().cross(dir),ang=Math.acos(Math.max(-1,Math.min(1,q.dot(dir.clone().normalize()))))
      if(axis.lengthSq()>1e-8){axis.normalize();for(const p of pts)p.applyAxisAngle(axis,ang)}
    }
    for(const [a,b,c] of faces)tri(pts[a].clone().add(center),pts[b].clone().add(center),pts[c].clone().add(center),color,jitter)
  }
  // Folha em losango com dobra central: 4 triângulos. `dir` é a direção da
  // folha (não precisa ser horizontal), `up` a normal aproximada da face.
  function leaf(base,dir,length,width,color,{up=vec(0,1,0),bend=0,fold=.15,jitter=.15}={}){
    const d=dir.clone().normalize()
    const side=vec().crossVectors(d,up).normalize()
    if(side.lengthSq()<1e-6)side.set(1,0,0)
    const face=vec().crossVectors(side,d).normalize()
    const mid=base.clone().addScaledVector(d,length*.45).addScaledVector(face,length*fold*.3)
    const tip=base.clone().addScaledVector(d,length).addScaledVector(face,-bend*length)
    const l=mid.clone().addScaledVector(side,-width*.5).addScaledVector(face,-width*fold)
    const r=mid.clone().addScaledVector(side,width*.5).addScaledVector(face,-width*fold)
    tri(base,mid,l,color,jitter);tri(base,r,mid,color,jitter)
    tri(l,mid,tip,color,jitter);tri(mid,r,tip,color,jitter)
    return tip
  }
  // Lâmina estreita de capim: 2 triângulos, arqueada.
  function blade(base,dir,length,width,color,{droop=.25,jitter=.15}={}){
    const d=dir.clone().normalize(),side=vec(-d.z,0,d.x).normalize()
    if(side.lengthSq()<1e-6)side.set(1,0,0)
    const mid=base.clone().addScaledVector(d,length*.55)
    const tip=base.clone().addScaledVector(d,length).add(vec(0,-droop*length*.5,0))
    tri(base.clone().addScaledVector(side,-width*.5),base.clone().addScaledVector(side,width*.5),mid,color,jitter)
    tri(mid.clone().addScaledVector(side,-width*.3),mid.clone().addScaledVector(side,width*.3),tip,color,jitter)
  }
  // Disco/leque horizontal (vitória-régia, flor aberta).
  function disc(center,radius,sides,color,{rim=0,rimColor=color,lift=0,jitter=.08}={}){
    const ring=Array.from({length:sides},(_,i)=>{
      const a=i*tau/sides
      return center.clone().add(vec(Math.cos(a)*radius,lift,Math.sin(a)*radius))
    })
    for(let i=0;i<sides;i++)tri(center,ring[(i+1)%sides],ring[i],color,jitter)
    if(rim)for(let i=0;i<sides;i++){
      const a=ring[i],b=ring[(i+1)%sides]
      quad(a,b,b.clone().add(vec(0,rim,0)),a.clone().add(vec(0,rim,0)),rimColor,jitter)
    }
    return ring
  }
  function box(center,size,color,opts){
    const [sx,sy,sz]=size.map(v=>v/2)
    const p=(x,y,z)=>center.clone().add(vec(x*sx,y*sy,z*sz))
    const j=opts?.jitter??.08
    quad(p(-1,-1,1),p(1,-1,1),p(1,1,1),p(-1,1,1),color,j)
    quad(p(1,-1,-1),p(-1,-1,-1),p(-1,1,-1),p(1,1,-1),color,j)
    quad(p(1,-1,1),p(1,-1,-1),p(1,1,-1),p(1,1,1),color,j)
    quad(p(-1,-1,-1),p(-1,-1,1),p(-1,1,1),p(-1,1,-1),color,j)
    quad(p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1),color,j)
  }
  function count(){return positions.length/9}
  function finish(){
    const g=new BufferGeometry()
    const normals=new Float32Array(positions.length)
    for(let i=0;i<positions.length;i+=9){
      ab.set(positions[i+3]-positions[i],positions[i+4]-positions[i+1],positions[i+5]-positions[i+2])
      ac.set(positions[i+6]-positions[i],positions[i+7]-positions[i+1],positions[i+8]-positions[i+2])
      n.crossVectors(ab,ac)
      if(n.lengthSq()<1e-20)n.set(0,1,0)
      n.normalize()
      for(let k=0;k<9;k+=3){normals[i+k]=n.x;normals[i+k+1]=n.y;normals[i+k+2]=n.z}
    }
    g.setAttribute('position',new Float32BufferAttribute(positions,3))
    g.setAttribute('normal',new Float32BufferAttribute(normals,3))
    g.setAttribute('color',new Float32BufferAttribute(colors,3))
    g.computeBoundingBox();g.computeBoundingSphere()
    g.userData.triangles=positions.length/9
    return g
  }
  return {tri,quad,prism,cone,blob,leaf,blade,disc,box,frame,count,finish,vec}
}
