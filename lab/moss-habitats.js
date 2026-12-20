import {Color} from 'three'
import {encodeSlopes} from '../src/surface-map.js'

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const TAU=Math.PI*2

function hash3(x,y,z,s){
  const n=Math.sin(x*127.1+y*311.7+z*74.7+s*19.19)*43758.5453123
  return n-Math.floor(n)
}
function noise3(x,y,z,s){
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z)
  const fx=x-ix,fy=y-iy,fz=z-iz
  const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),w=fz*fz*(3-2*fz)
  const h=(dx,dy,dz)=>hash3(ix+dx,iy+dy,iz+dz,s)
  const a=mix(mix(h(0,0,0),h(1,0,0),u),mix(h(0,1,0),h(1,1,0),u),v)
  const b=mix(mix(h(0,0,1),h(1,0,1),u),mix(h(0,1,1),h(1,1,1),u),v)
  return mix(a,b,w)
}
function noise2(x,y,period,s){
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy
  const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),wrap=n=>((n%period)+period)%period
  const h=(dx,dy)=>hash3(wrap(ix+dx),wrap(iy+dy),0,s)
  return mix(mix(h(0,0),h(1,0),u),mix(h(0,1),h(1,1),u),v)
}
function smin(a,b,k){
  const h=clamp(.5+.5*(b-a)/k)
  return mix(b,a,h)-k*h*(1-h)
}
function smax(a,b,k){return -smin(-a,-b,k)}
function dot3(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
function norm3(a){const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]}

function makeRoot(seed){
  const paths=[
    {cutStart:true,cutEnd:true,p:[
      [-1.105,.651,-.38,.121],[-.77,.49,-.04,.26],[-.47,.47,.18,.33],[-.13,.42,.29,.36],
      [.20,.44,.17,.35],[.48,.51,-.08,.32],[.50,.59,-.34,.27],[.28,.61,-.58,.22],
      [.06,.54,-.58,.19],[-.06,.47,-.37,.17],[.18,.43,-.25,.13],[.46,.48,-.31,.10],
      [.765,.703,-.48,.105],[1.063,.774,-.24,.058]
    ]},
    {cutEnd:true,p:[[-.64,.48,.045,.22],[-.76,.54,.12,.19],[-.88,.69,.29,.15],[-1.049,.577,.673,.069]]},
    {cutEnd:true,p:[[.09,.45,.23,.22],[.23,.34,.49,.20],[.62,.19,.70,.14],[1.083,.116,.43,.048]]},
    {cutEnd:true,p:[[.42,.51,-.075,.20],[.64,.36,.12,.17],[.78,.19,.30,.11],[.927,.157,.234,.056]]},
    {cutEnd:true,p:[[-.39,.47,.17,.20],[-.53,.34,-.035,.145],[-.67,.17,-.27,.10],[-.78,.028,-.43,.05]]}
  ]
  const limbs=paths.map((path,id)=>{
    const points=path.p.map(([x,y,z,r])=>[x,y,z,r*(id===0?.801:.925)])
    let arc=0
    const segs=[]
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],delta=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],len=Math.hypot(...delta)
      const axis=norm3(delta),ref=Math.abs(axis[1])>.86?[0,0,1]:[0,1,0]
      const u=norm3([axis[1]*ref[2]-axis[2]*ref[1],axis[2]*ref[0]-axis[0]*ref[2],axis[0]*ref[1]-axis[1]*ref[0]])
      const v=norm3([axis[1]*u[2]-axis[2]*u[1],axis[2]*u[0]-axis[0]*u[2],axis[0]*u[1]-axis[1]*u[0]])
      segs.push({a,b,axis,u,v,len,arc,r0:a[3],r1:b[3],phase:seed*.031+id*2.317})
      arc+=len
    }
    return {...path,segs,points,blend:id===0?.025:.055,id}
  })
  const field=p=>{
    let total=Infinity
    for(const limb of limbs){
      let limbD=Infinity
      for(let i=0;i<limb.segs.length;i++){
        const q=limb.segs[i],delta=[p[0]-q.a[0],p[1]-q.a[1],p[2]-q.a[2]]
        const along=dot3(delta,q.axis),t=clamp(along,0,q.len),cx=q.a[0]+q.axis[0]*t,cy=q.a[1]+q.axis[1]*t,cz=q.a[2]+q.axis[2]*t
        const off=[p[0]-cx,p[1]-cy,p[2]-cz],radial=Math.hypot(...off)
        const angle=Math.atan2(dot3(off,q.v),dot3(off,q.u)),arc=q.arc+t
        const ridges=.112*Math.sin(angle*7-arc*7.1+q.phase)+.044*Math.cos(angle*13+arc*12.7+q.phase*.7)
        const radius=mix(q.r0,q.r1,t/q.len)*(1+ridges)
        let d=Math.hypot(radial,Math.max(-along,0),Math.max(along-q.len,0))-radius
        if(i===0&&limb.cutStart)d=Math.max(d,-along)
        if(i===limb.segs.length-1&&limb.cutEnd)d=Math.max(d,along-q.len)
        limbD=limbD===Infinity?d:smin(limbD,d,.018)
      }
      total=total===Infinity?limbD:smin(total,limbD,limb.blend)
    }
    return total
  }
  const capTone=(p)=>{
    let best=0,tone=0
    for(const limb of limbs){
      const ends=[]
      if(limb.cutStart)ends.push({start:limb.points[0],seg:limb.segs[0],at:0})
      if(limb.cutEnd)ends.push({start:limb.points.at(-1),seg:limb.segs.at(-1),at:1})
      for(const end of ends){
        const q=end.seg,center=end.start,axis=end.at?q.axis.map(x=>-x):q.axis
        const d=[p[0]-center[0],p[1]-center[1],p[2]-center[2]],ax=dot3(d,axis)
        const radial=Math.hypot(d[0]-axis[0]*ax,d[1]-axis[1]*ax,d[2]-axis[2]*ax),r=center[3]
        const cap=clamp(1-Math.abs(ax)/.024)*(1-smooth(.97,1.10,radial/r))
        if(cap>best){best=cap;tone=radial/r}
      }
    }
    return [best,tone]
  }
  const colorAt=(p,n)=>{
    const grain=noise3(p[0]*5.6,p[1]*10.1,p[2]*5.6,seed)-.5
    const groove=Math.sin((p[1]*9.7+p[2]*4.1+noise3(p[0]*2,p[1]*2,p[2]*2,seed)*.35)*TAU)
    const bark=new Color(0x593e2f),shadow=new Color(0x322522),sunlit=new Color(0x92755f)
    bark.multiplyScalar(.91+.14*n[1]+grain*.24+groove*.055)
    bark.lerp(shadow,clamp(-n[1]*.18))
    bark.lerp(sunlit,clamp(n[1]*.16+grain*.12))
    const [cap,r]=capTone(p)
    if(cap>.01){
      const rings=Math.sin(r*63+noise3(p[0]*22,p[1]*18,p[2]*22,seed)*1.5)
      const end=new Color(r<.28?0x62402d:(rings>.35?0xb58a5d:0x80563b))
      bark.lerp(end,cap*.95)
    }
    return bark
  }
  return {field,colorAt,bounds:{min:[-1.34,-.075,-.88],max:[1.27,1.02,.92]},step:.071}
}

function makeStone(seed){
  // The broken planes, softer weathered edges and a connected pair of
  // fissures also give the colonies concave and exposed regions to test.
  const cuts=[
    [-.72,.47,.51,.569],[.59,.77,.24,.55],[.093,.94,-.312,.438],
    [.34,-.143,.95,.524],[-.186,.965,.196,.451],[.86,.13,-.54,.643],
    [-.831,-.37,.338,.612],[.72,-.497,.416,.603]
  ]
  function distance(p){
    const x=p[0],y=p[1]-.497,z=p[2]
    const form=Math.pow((x/.868)**4+(y/.544)**4+(z/.657)**4,.25)
    let stone=Math.max((form-1)*.52,.012-p[1])
    for(const [a,b,c,h] of cuts)stone=smax(stone,x*a+y*b+z*c-h,.031)
    const weather=noise3(x*4.77,y*5.683,z*4.28,seed)-.5
    const strata=noise3(2*x,y*10+z*.8,x-z*.721,seed+7)-.5
    return stone+(.083*weather+.047*strata)*smooth(.044,.36,p[1])
  }
  function seams([x,y,z]){
    const drift=noise3(x*8,y*8,z*8,seed+2)-.5
    const cut=Math.abs(.165+x-.219*z-.501*y+.112*drift)
    const cross=Math.abs(y-.502+x*.294-z*.158+.064*drift)
    return Math.min(cut,Math.max(cross,.241-x))
  }
  function field(p){
    const stone=distance(p)
    if(Math.abs(stone)>.147)return stone
    return stone+.081*(1-smooth(.002,.063,seams(p)))*smooth(.06,.621,p[1])
  }
  function colorAt(p,n){
    const iron=noise3(p[0]*2.59,p[1]*3.176,p[2]*2.61,seed+31)
    const mineral=noise3(p[0]*7.1,p[1]*7.1,p[2]*7.1,seed)-.5
    const fleck=noise3(p[0]*31,p[1]*29,p[2]*33,seed+7)-.5
    const c=new Color(0x565960).lerp(new Color(0x95816e),smooth(.19,.872,iron))
    c.multiplyScalar(.907+.123*n[1]+mineral*.584+fleck*.417)
    const seam=seams(p)
    c.multiplyScalar((.57+.43*smooth(.018,.083,seam))*(.586+.414*smooth(.004,.345,p[1])))
    return c
  }
  return {field,colorAt,bounds:{min:[-.96,-.074,-.751],max:[.96,1.18,.754]},step:.068}
}

function roundedBox(p,c,b,r){
  const q=[Math.abs(p[0]-c[0])-b[0]+r,Math.abs(p[1]-c[1])-b[1]+r,Math.abs(p[2]-c[2])-b[2]+r]
  return Math.hypot(Math.max(q[0],0),Math.max(q[1],0),Math.max(q[2],0))+
    Math.min(Math.max(q[0],q[1],q[2]),0)-r
}
function makeWall(seed){
  const hx=1.025,hy=.575,back=-.17,coreFront=.117,blockBack=-.145
  const blocks=[],rows=[
    [-1.025,-.55,.09,.66,1.025],[-1.025,-.78,-.16,.52,1.025],
    [-1.025,-.47,.24,.79,1.025],[-1.025,-.68,.03,.69,1.025]
  ]
  for(let row=0;row<4;row++){
    const y0=row*1.15/4,y1=(row+1)*1.15/4,edges=rows[row],jitter=[]
    for(let i=0;i<edges.length;i++)jitter.push(i===0||i===edges.length-1?0:(hash3(i,row,2,seed)-.5)*.014)
    for(let i=1;i<edges.length;i++){
      const left=edges[i-1]+(i===1?.006:.019)+jitter[i-1]
      const right=edges[i]-(i===edges.length-1?.006:.019)+jitter[i]
      const low=y0+(row===0?.004:.021)+(hash3(i,row,3,seed)-.5)*.012
      const high=y1-(row===3?.004:.021)+(hash3(i,row,4,seed)-.5)*.012
      const front=.171+(hash3(i,row,5,seed)-.5)*.012
      const zc=(front+blockBack)*.5,hz=(front-blockBack)*.5
      blocks.push({c:[(left+right)*.5,(low+high)*.5,zc],b:[(right-left)*.5,(high-low)*.5,hz],r:.018+hash3(i,row,6,seed)*.009,row,index:i})
    }
  }
  const core={c:[0,hy, (back+coreFront)*.5],b:[hx,hy,(coreFront-back)*.5],r:.032}
  const field=p=>{
    let f=roundedBox(p,core.c,core.b,core.r)
    if(f>.12)return f
    if(f>-.09)for(const block of blocks)f=Math.min(f,roundedBox(p,block.c,block.b,block.r))
    const weather=.0057*Math.sin(p[0]*29+seed*.021)*Math.sin(p[1]*34-p[2]*13)
    return f+weather*(1-smooth(.015,.11,Math.abs(f)))
  }
  const colorAt=(p,n)=>{
    const face=smooth(.145,.168,p[2]),coarse=noise3(p[0]*4,p[1]*5,p[2]*8,seed)-.5
    const grit=noise3(p[0]*24,p[1]*27,p[2]*31,seed+3)-.5
    const c=new Color(0xb89875)
    c.multiplyScalar(.89+.13*n[1]+face*.13+coarse*.20+grit*.13)
    const joint=(1-smooth(.109,.147,p[2]))*(1-face)
    c.lerp(new Color(0x594e47),joint*.62)
    if(face>.5){
      const row=clamp(Math.floor(p[1]/(1.15/4)),0,3)
      c.multiplyScalar(.94+row*.025+(hash3(row,Math.floor((p[0]+1.025)*4),7,seed)-.5)*.12)
    }
    return c
  }
  return {field,colorAt,bounds:{min:[-1.115,-.075,-.255],max:[1.115,1.225,.255]},step:.0573}
}

const tets=[
  [[0,0,0],[1,0,0],[1,1,0],[1,1,1]],[[0,0,0],[1,0,0],[1,0,1],[1,1,1]],
  [[0,0,0],[0,1,0],[1,1,0],[1,1,1]],[[0,0,0],[0,1,0],[0,1,1],[1,1,1]],
  [[0,0,0],[0,0,1],[1,0,1],[1,1,1]],[[0,0,0],[0,0,1],[0,1,1],[1,1,1]]
]
const tetEdges=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]]

function polygonOrder(ids,positions,insideCenter,outsideCenter){
  const n=norm3([outsideCenter[0]-insideCenter[0],outsideCenter[1]-insideCenter[1],outsideCenter[2]-insideCenter[2]])
  const seed=Math.abs(n[1])<.85?[0,1,0]:[1,0,0]
  const u=norm3([n[1]*seed[2]-n[2]*seed[1],n[2]*seed[0]-n[0]*seed[2],n[0]*seed[1]-n[1]*seed[0]])
  const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]]
  const c=[0,0,0]
  for(const id of ids){c[0]+=positions[id*3]/ids.length;c[1]+=positions[id*3+1]/ids.length;c[2]+=positions[id*3+2]/ids.length}
  return ids.sort((a,b)=>{
    const pa=[positions[a*3]-c[0],positions[a*3+1]-c[1],positions[a*3+2]-c[2]]
    const pb=[positions[b*3]-c[0],positions[b*3+1]-c[1],positions[b*3+2]-c[2]]
    return Math.atan2(dot3(pa,v),dot3(pa,u))-Math.atan2(dot3(pb,v),dot3(pb,u))
  })
}

function extract(spec,step){
  const {min,max}=spec.bounds
  const nx=Math.ceil((max[0]-min[0])/step)+1,ny=Math.ceil((max[1]-min[1])/step)+1,nz=Math.ceil((max[2]-min[2])/step)+1
  const dx=(max[0]-min[0])/(nx-1),dy=(max[1]-min[1])/(ny-1),dz=(max[2]-min[2])/(nz-1)
  const count=nx*ny*nz,values=new Float32Array(count),positions=[],vertexNormals=[],indices=[],edgeMap=new Map()
  const id=(x,y,z)=>(z*ny+y)*nx+x
  const point=(x,y,z)=>[min[0]+x*dx,min[1]+y*dy,min[2]+z*dz]
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const p=point(x,y,z),i=id(x,y,z),value=spec.field(p),bias=step*.01
    const tie=hash3(x,y,z,713)-.5
    values[i]=Math.abs(value)<bias?(value<0?-1:value>0?1:tie<0?-1:1)*bias:value+tie*1e-5
  }
  const gx=new Float32Array(count),gy=new Float32Array(count),gz=new Float32Array(count)
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const xm=Math.max(0,x-1),xp=Math.min(nx-1,x+1),ym=Math.max(0,y-1),yp=Math.min(ny-1,y+1),zm=Math.max(0,z-1),zp=Math.min(nz-1,z+1),i=id(x,y,z)
    gx[i]=(values[id(xp,y,z)]-values[id(xm,y,z)])/((xp-xm)*dx||dx)
    gy[i]=(values[id(x,yp,z)]-values[id(x,ym,z)])/((yp-ym)*dy||dy)
    gz[i]=(values[id(x,y,zp)]-values[id(x,y,zm)])/((zp-zm)*dz||dz)
  }
  function vertex(ia,ib,pa,pb,va,vb){
    const lo=Math.min(ia,ib),hi=Math.max(ia,ib),key=lo*count+hi,old=edgeMap.get(key)
    if(old!==undefined)return old
    let t=va/(va-vb);t=clamp(t)
    const out=positions.length/3
    positions.push(mix(pa[0],pb[0],t),mix(pa[1],pb[1],t),mix(pa[2],pb[2],t))
    vertexNormals.push(mix(gx[ia],gx[ib],t),mix(gy[ia],gy[ib],t),mix(gz[ia],gz[ib],t))
    edgeMap.set(key,out)
    return out
  }
  for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
    const ids=[id(x,y,z),id(x+1,y,z),id(x,y+1,z),id(x+1,y+1,z),id(x,y,z+1),id(x+1,y,z+1),id(x,y+1,z+1),id(x+1,y+1,z+1)]
    let inside=false,outside=false
    for(const i of ids){if(values[i]<0)inside=true;else outside=true}
    if(!inside||!outside)continue
    const pts=[[x,y,z],[x+1,y,z],[x,y+1,z],[x+1,y+1,z],[x,y,z+1],[x+1,y,z+1],[x,y+1,z+1],[x+1,y+1,z+1]].map(q=>point(...q))
    for(const tet of tets){
      const ti=tet.map(([a,b,c])=>ids[(c*4)+(b*2)+a]),tp=tet.map(([a,b,c])=>pts[(c*4)+(b*2)+a]),tv=ti.map(i=>values[i])
      let ins=[],outs=[]
      for(let j=0;j<4;j++)(tv[j]<0?ins:outs).push(j)
      if(!ins.length||!outs.length)continue
      const ic=[0,0,0],oc=[0,0,0]
      for(const j of ins){ic[0]+=tp[j][0]/ins.length;ic[1]+=tp[j][1]/ins.length;ic[2]+=tp[j][2]/ins.length}
      for(const j of outs){oc[0]+=tp[j][0]/outs.length;oc[1]+=tp[j][1]/outs.length;oc[2]+=tp[j][2]/outs.length}
      const crossings=[]
      for(const [a,b] of tetEdges)if((tv[a]<0)!==(tv[b]<0))crossings.push(vertex(ti[a],ti[b],tp[a],tp[b],tv[a],tv[b]))
      const poly=polygonOrder(crossings,positions,ic,oc),outward=[oc[0]-ic[0],oc[1]-ic[1],oc[2]-ic[2]]
      for(let j=1;j<poly.length-1;j++){
        const tri=[poly[0],poly[j],poly[j+1]],a=tri[0],b=tri[1],c=tri[2]
        const ab=[positions[b*3]-positions[a*3],positions[b*3+1]-positions[a*3+1],positions[b*3+2]-positions[a*3+2]]
        const ac=[positions[c*3]-positions[a*3],positions[c*3+1]-positions[a*3+1],positions[c*3+2]-positions[a*3+2]]
        const face=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]]
        if(dot3(face,outward)<0)[tri[1],tri[2]]=[tri[2],tri[1]]
        indices.push(...tri)
      }
    }
  }
  const normals=new Float32Array(positions.length),colors=new Float32Array(positions.length)
  for(let i=0;i<positions.length;i+=3){
    const p=[positions[i],positions[i+1],positions[i+2]]
    const n=norm3([vertexNormals[i],vertexNormals[i+1],vertexNormals[i+2]])
    normals.set(n,i)
    spec.colorAt(p,n).toArray(colors,i)
  }
  return {position:Float32Array.from(positions),normal:normals,color:colors,index:Uint16Array.from(indices)}
}

// A tileable height print with fissures and a pair of gradient channels.
function microMap(kind,seed){
  const n=256,grain=new Uint8Array(n*n*4),root=kind==='root'
  const relief=new Float32Array(n*n)
  const nx=root?5:7,ny=root?22:7
  const cells=Array.from({length:nx*ny},(_,i)=>[
    .11+.78*hash3(i,11,0,seed),.09+.82*hash3(i,5,0,seed),hash3(i,9,0,seed)
  ])
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n
    const warp=noise2(u*5,v*5,5,seed+11)-.5
    const drift=noise2(u*11,v*11,11,seed+17)-.5
    const fine=noise2(41*u,41*v,41,seed+33)-.5
    const dust=hash3(x,y,1,seed)-.5
    const X=nx*(u+.093*warp+.048*drift+.014*fine)
    const Y=ny*(v+(root?.053:.104)*warp+.017*drift+.005*fine)
    const i=Math.floor(X),j=Math.floor(Y)
    let a=8,b=8,tint=0
    for(let k=j-1;k<=j+1;k++)for(let l=i-1;l<=i+1;l++){
      const c=cells[((k+ny)%ny)*nx+(l+nx)%nx]
      const dx=l+c[0]-X,dy=k+c[1]-Y,d=dx*dx+dy*dy
      if(d<a){b=a;a=d;tint=c[2]-.5}
      else if(d<b)b=d
    }
    const rim=Math.sqrt(b)-Math.sqrt(a)
    const cracks=(1-smooth(.013,root?.203:.094,rim))*smooth(-.481,root?.046:.316,warp+.39*drift)
    const grit=.5+.51*fine+.519*dust
    const flake=root?.134*Math.sin((Y*1.5+drift)*TAU)+.029*Math.sin((Y*3+fine*.45)*TAU):.22*drift+.109*fine
    const k=4*(y*n+x)
    const layer=.554+.17*tint+.349*warp+.197*fine+flake-.313*cracks
    const pigment=.49*tint+.344*drift+.269*warp+.238*dust
    grain[k]=255*clamp(layer+.249*pigment+.239*(grit-.5))
    grain[k+1]=255*clamp(cracks)
    relief[k/4]=layer+.131*(grit-.5)-.167*cracks
  }
  encodeSlopes(grain,n,relief)
  return grain
}

export function mossHabitat(kind,seed=713){
  if(!['root','stone','wall'].includes(kind))throw new RangeError('Unknown moss habitat')
  const spec=kind==='root'?makeRoot(seed):kind==='stone'?makeStone(seed):makeWall(seed)
  return {...extract(spec,spec.step),grain:microMap(kind,seed)}
}
