import * as T from 'three/webgpu'
import {createBiome,createGrass,createWildPlant,plantCatalog,random} from 'flora-brasil'

const {smoothstep}=T.MathUtils
const pi=Math.PI,tau=2*pi
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const color=hex=>new T.Color(hex)
const sat=x=>Math.min(1,Math.max(0,x))
const trail=z=>.24+.52*Math.sin(1.03*z-1.11)
const trailEdge=(x,z)=>Math.abs(x-trail(z))-.43
function floorAt(x,z){
  const g=smoothstep(trailEdge(x,z),-.31,2.88)
  const ridge=.38+.25*Math.sin(x*1.65+z*.91)+.13*Math.cos(z*2.9-x*.72)
  return g*ridge+smoothstep(-z,4.4,11.49)*(1.36+.56*Math.sin(.93*x))
    +.127*Math.sin(.63*z+.64*x)+.029*Math.sin(2.46*x-1.78*z)-.067
}
const atEye=(x,z)=>[x,floorAt(x,z)+1.62,z]
export const woodlandViews={
  trail:{target:[-.18,1.44,-.13],eye:atEye(.372,4.57),lens:51},
  ridge:{target:[1.01,1.24,.53],eye:[2.86,2.627+1.62,-1.69],lens:54},
  shelter:{target:[-1.43,1.289,.89],eye:atEye(.08,3.781),lens:53},
  canopy:{target:[1.48,1.719,.071],eye:atEye(-.23,2.13),lens:47}
}

// A small repeatable height field for the lab support. The same field
// supplies the albedo and tangent-space slopes. The map follows arc
// length, so thicker sections of the root do not stretch the grain.
function grain(bark){
  const w=256,h=bark?512:256,field=new Float32Array(w*h)
  const rgb=new Uint8Array(w*h*4),normals=new Uint8Array(rgb.length)
  const rng=random(bark?842:392)
  const table=Float32Array.from({length:256*256},()=>rng()-.5)
  function noise(x,y,nx,ny){
    x*=nx;y*=ny
    const ix=Math.floor(x),iy=Math.floor(y),a=ix&(nx-1),b=iy&(ny-1)
    const c=(ix+1)&(nx-1),d=(iy+1)&(ny-1)
    const u=(x-ix)**2*(3-2*(x-ix)),v=(y-iy)**2*(3-2*(y-iy))
    return (1-v)*(table[b*256+a]*(1-u)+table[b*256+c]*u)+v*(table[d*256+a]*(1-u)+table[d*256+c]*u)
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h
    const vein=noise(u,v,8,4)*.061+noise(u,v,32,8)*.017
    const x=u+vein+.006*noise(u,v,64,16)
    const bends=Math.sin((x*13+noise(u,v,16,2)*.44)*tau)
    const grooves=Math.abs(noise(x,v,32,4)*.76+noise(x,v,64,8)*.22+bends*.141)
    const split=1-smoothstep(grooves,.008,.093)
    const grit=noise(x,v,128,64)*.21+noise(u,v,128,128)*.11+.081*(rng()-.5)
    const wood=.61+.116*bends+.35*grooves-.24*split+.156*noise(x,v,32,16)
    const moss=.67+.26*noise(u,v,4,4)+.27*noise(x,v,16,16)+.31*noise(u,v,64,64)
    const tone=(bark?(wood-.677)*1.46+.64:moss)+grit
    field[j*w+i]=tone
    const shade=255*sat(tone+.157),k=4*(j*w+i)
    rgb[k]=shade;rgb[k+1]=shade;rgb[k+2]=shade;rgb[k+3]=255
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=field[j*w+(i+w-1)%w]-field[j*w+(i+1)%w]
    const y=field[(j+h-1)%h*w+i]-field[(j+1)%h*w+i]
    const z=bark?.316:.427,s=127/Math.hypot(x,y,z),k=4*(j*w+i)
    normals[k]=128+x*s;normals[k+1]=128+y*s;normals[k+2]=128+z*s;normals[k+3]=255
  }
  return {rgb,normals,w,h}
}
let barkGrain,groundGrain
function material(bark,assets){
  const {rgb,normals,w,h}=bark?(barkGrain??=grain(true)):(groundGrain??=grain(false))
  function map(pixels){
    const t=new T.DataTexture(pixels,w,h)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter
    t.magFilter=T.LinearFilter;t.anisotropy=4;t.needsUpdate=true
    assets.push(t)
    return t
  }
  const m=new T.MeshStandardMaterial({map:map(rgb),normalMap:map(normals),vertexColors:true,roughness:.963})
  assets.push(m)
  return m
}

function humus(group,assets,planted){
  const ground=new T.PlaneGeometry(46,46,164,164).rotateX(-pi/2)
  const {position,uv}=ground.attributes,colors=new Float32Array(position.count*3)
  const soil=color(0x805136),brown=color(0x5c3e28),green=color(0x687439),shadow=color(0x21391c)
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),y=floorAt(x,z)
    const patch=.51+.26*Math.sin(x*2+Math.cos(1.37*z))+.18*Math.cos(4.5*z-.87*x)+.13*Math.sin(10*x+7*z)
    const bare=trailEdge(x,z)+.253*(patch-.5)
    const c=shadow.clone().lerp(green,patch).lerp(brown.clone().lerp(soil,patch),1-smoothstep(bare,-.24,.17))
    let occlusion=0
    // Root contact on the forest floor is static. Bake this attenuation
    // into the ground grid while it is being built, even in Eco mode.
    if(Math.abs(x)<6&&Math.abs(z)<7)for(const p of planted){
      const d2=(p.x-x)**2+(p.z-z)**2
      occlusion=Math.max(occlusion,1-d2/p.area)
    }
    c.multiplyScalar((.74+.44*patch)*(1-.61*occlusion*occlusion))
    c.toArray(colors,3*i)
    position.setY(i,y)
    uv.setXY(i,x*.69,z*.69)
  }
  ground.setAttribute('color',new T.BufferAttribute(colors,3))
  ground.computeVertexNormals()
  const mesh=new T.Mesh(ground,material(false,assets))
  mesh.receiveShadow=true
  group.add(mesh);assets.push(ground)
}

// A lab-scale support for plants on elevated ground and under overhangs.
// The rise, diameter and walking surface stay constant across both looks.
const limbs=[
  // Main crossing and buttresses
  [[-5.8,-1.7,2.1,1.51],[-4.31,1.89,.37,1.67],[-3.14,3,-.56,1.19],
    [-1.34,3.54,-1.52,.865],[.37,3.47,-2.14,.694],[2.28,2.45,-2.46,.587],
    [3.89,.78,-2.87,.632],[5.3,-.32,-3.93,.386],[7.2,-1,-3.15,.087]],
  [[-4.52,2.13,.37,1.31],[-3.14,1.34,1.24,.975],[-2.58,.85,2.02,.656],
    [-1.62,.29,2.89,.401],[-.678,-.16,2.71,.198],[.36,-.61,2.98,.116]],
  [[-3.63,2.84,-.38,1.15],[-3.46,2.15,-1.96,.901],[-2.52,1.22,-3.65,.681],
    [-2.71,.71,-5.45,.473],[-2.36,.1,-6.61,.268],[-1.28,-.48,-7.76,.115]],
  [[6.2,-1.09,4.87,1.4],[4.3,.28,2.66,1.39],[3.75,.97,.55,1.18],
    [2.91,1.81,-1.46,.809],[2.07,2.49,-2.72,.704],[1.92,2.34,-3.87,.551],
    [2.18,1.43,-5.22,.327],[1.73,.11,-6.42,.239],[1.69,-.61,-6.97,.151]],
  [[3.93,.896,.69,.79],[2.44,.38,1.34,.544],[1.89,.277,2.18,.476],
    [1.32,.02,3.42,.253],[1.33,-.26,4.68,.189],[.96,-.73,5.75,.052]],
  // Narrow, sinuous roots track the inside of the arch before dividing.
  [[-3.64,2.49,-.13,.37],[-2.93,2.46,.297,.304],[-2.11,2.577,-.558,.272],
    [-1.17,2.807,-1.118,.219],[-.387,2.764,-1.416,.182],[.347,2.815,-1.482,.143],
    [1.01,2.534,-1.701,.097],[1.68,2.65,-2.36,.063]],
  [[-2.835,2.445,.315,.179],[-2.38,1.986,-.168,.148],[-1.956,1.583,-.916,.102],
    [-1.776,1.077,-1.146,.079],[-1.83,.396,-.924,.044],[-1.89,-.06,-.88,.023]],
  [[2.796,1.674,-1.15,.269],[2.116,1.627,-1.576,.164],[1.72,1.36,-2.08,.138],
    [1.86,.94,-2.42,.091],[1.678,.337,-2.382,.052],[1.482,-.36,-2.677,.013]],
  [[1.94,1.55,-1.777,.117],[1.527,1.22,-1.829,.077],[1.416,.82,-1.797,.063],
    [1.502,.399,-1.31,.036],[1.268,-.211,-1.12,.012]],
  // Secondary ridges follow and then separate from the parent.
  [[-4.35,1.75,1.41,.63],[-3.148,2.36,.13,.487],[-2.059,2.79,-.78,.397],
    [-1.263,2.99,-1.29,.274],[-.22,2.92,-1.98,.19],[.48,3.19,-2.28,.157]],
  [[-3.6,1.62,-1.75,.61],[-2.41,1.3,-2.01,.337],[-1.763,.468,-2.67,.268],
    [-1.04,.18,-2.88,.201],[-.51,.068,-3.47,.137],[.56,-.56,-3.97,.041]],
  [[-2.85,.846,2.06,.461],[-2.12,.471,1.71,.284],[-1.32,.246,1.36,.181],
    [-.705,.124,1.433,.118],[.023,-.35,1.14,.047]],
  [[2.74,1.51,-1.31,.538],[2.87,1.07,-2.29,.437],[2.08,.531,-3.65,.352],
    [1.6,.311,-4.24,.254],[.93,-.161,-4.39,.175],[.324,-.49,-4.37,.051]],
  [[2.41,2.47,-2.35,.383],[1.73,2.39,-2.09,.303],[1.16,2.83,-2.09,.264],
    [.23,2.98,-1.67,.211],[-.48,3.16,-1.45,.185]],
  [[1.82,.176,2.36,.352],[1.41,.223,1.54,.18],[1.5,.204,.65,.124],[1.26,-.32,-.2,.048]],
  [[-3.97,1.19,1.883,.65],[-3.512,.716,2.78,.54],[-3.238,.614,3.24,.23],[-2.91,-.511,4.14,.11]]
]

function roots(group,assets,quality){
  const vertices=[],colors=[],uv=[],indices=[],seams=[]
  const bark=color(0x865439),heart=color(0x3c251a),moss=color(0x768032),dark=color(0x314321)
  function sweep(points,id,distant=false){
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>vec(x,y,z)))
    const length=curve.getLength(),span=points[0][3]
    const rows=Math.ceil(length*(distant?1.38:span>.66?5:4.71))
    const sides=distant?10:span>.74?32:span>.4?19:span>.21?12:7
    const frames=curve.computeFrenetFrames(rows,false)
    const turns=Math.max(1,Math.round(tau*span*.57/1.94))
    const origin=vertices.length/3,phase=id*7.317
    for(let i=0;i<=rows;i++){
      const t=i/rows,h=curve.getUtoTmapping(t)*(points.length-1)
      const k=Math.min(points.length-2,Math.floor(h)),s=h-k
      const r=points[k][3]*(1-s)+points[k+1][3]*s
      const center=curve.getPointAt(t),axis=frames.normals[i],side=frames.binormals[i]
      const arc=t*length,twist=.317*Math.sin(.63*arc+phase)+.74*t
      const row=vertices.length/3
      seams.push([row,row+sides])
      for(let j=0;j<=sides;j++){
        const a=tau*j/sides+twist
        const n=axis.clone().multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a))
        const lobe=.074*Math.sin(5*a+phase+t*7)+.111*Math.cos(3*a+phase-t*5)
        const folds=.057*Math.cos(a*11+phase+arc*2.7)+.067*Math.sin(a*7-t*13+1.4*Math.cos(arc))
        const radius=r*(1+lobe+folds)
        const p=center.clone().addScaledVector(n,radius)
        p.y-=n.y*radius*.106
        const tide=.27*Math.sin(arc*5.47+3.1*Math.sin(a*3+phase))+.17*Math.sin(a*13-arc*7.2)
        const green=smoothstep(n.y+tide,-.03,.79)
        const c=heart.clone().lerp(bark,sat(.47+folds*3.47+.36*n.y+.142*tide))
        c.lerp(dark.clone().lerp(moss,sat(.41+.49*n.y+tide*1.1)),green)
        c.multiplyScalar((.58+.47*smoothstep(p.y,-.18,.83))*(.96+lobe))
        if(distant)c.multiplyScalar(.47)
        vertices.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b)
        uv.push(turns*j/sides,arc/2.83)
        if(i&&j<sides){
          const q=row+j
          indices.push(q-sides-1,q-sides,q,q,q-sides,q+1)
        }
      }
    }
    for(const i of [0,rows]){
      const row=origin+i*(sides+1)
      for(let j=1;j<sides-1;j++){
        if(i)indices.push(row,row+j,row+j+1)
        else indices.push(row,row+j+1,row+j)
      }
    }
  }
  limbs.forEach((limb,i)=>sweep(limb,i))
  sweep([[-5.7,-.94,-7.16,1.36],[-3.94,1.76,-7.17,.943],[-2.63,2.27,-7.22,.642],
    [-1.84,1.73,-7.04,.486],[-1.366,1.47,-7.83,.37],[-1.16,.52,-8.12,.201]],38)
  sweep([[4.31,-.23,-8.48,1.47],[3.66,2.23,-8.94,.97],[2.43,3.47,-9.41,.84],
    [1.01,5.37,-9.77,.734],[-2.29,6.43,-10.41,.568],[-7.88,2.47,-11.46,.344]],39)
  // Faded repeats frame the opening far behind the specimen group.
  for(let i=0;i<16;i++){
    const angle=i*tau/16+.17,d=vec(Math.cos(angle),0,Math.sin(angle)),s=vec(-d.z,0,d.x)
    const back=11.77+4.2*Math.sin(i*2.39)**2
    const path=[[-2.83,-1.66,1.41],[-1.41,2.36,1.34],[-.81,3.8,1.22],[.461,5.21,1.06],[1.51,7.33,.857],[2.21,13.07,.67]]
    const points=path.map(([x,y,r],j)=>{
      const p=d.clone().multiplyScalar(back+1.6*Math.sin(i+j*1.21)).addScaledVector(s,x)
      return [p.x,y*(1+.274*Math.sin(i*2.631)),p.z,r*(1+.46*Math.cos(i))]
    })
    sweep(points,52+i,true)
    const foot=points[2]
    sweep([foot,[foot[0]+s.x*1.72,2.92,foot[2]+s.z*1.72,.69],
      [foot[0]+s.x*3.23,1.43,foot[2]+s.z*3.23,.38],[foot[0]+s.x*3.4,-1.3,foot[2]+s.z*3.4,.271]],91+i,true)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  const normals=geo.attributes.normal,n=vec(),q=vec()
  for(const [a,b] of seams){
    n.fromBufferAttribute(normals,a).add(q.fromBufferAttribute(normals,b)).normalize()
    normals.setXYZ(a,n.x,n.y,n.z);normals.setXYZ(b,n.x,n.y,n.z)
  }
  const support=new T.Mesh(geo,material(true,assets))
  support.castShadow=quality===1;support.receiveShadow=true
  support.name='Root crossing'
  group.add(support);assets.push(geo)
  return support
}

// In a scanned scene, pick a shelf from above once when placing a stand.
// Keep the exact contact height on that shelf. The soil below can still
// carry other plants at the same horizontal coordinates.
function ledges(support,sites){
  const down=vec(0,-1,0),ray=new T.Raycaster(),hits=[]
  const roots=[]
  for(const [x,z,scale,yaw,ceiling=8] of sites){
    ray.set(vec(x,ceiling,z),down)
    hits.length=0;ray.intersectObject(support,false,hits)
    const hit=hits.find(item=>item.face.normal.y>.43&&item.point.y>floorAt(x,z)+.08)
    if(hit)roots.push({x,y:hit.point.y-.027*scale,z,scale,yaw})
  }
  return roots
}

export function buildWoodland(options){
  const {age,quality,seed,growth,season}=options
  const group=new T.Group(),assets=[],layers=[],large=[]
  const rng=random(seed)
  const common={quality,seed,growth,maturity:age,wetness:.14,season:season??'peak',heightAt:floorAt,castShadow:quality===1}
  function add(layer){
    layers.push(layer)
    group.add(layer.group)
    return layer
  }
  const planted=[],support=roots(group,assets,quality)
  add(createGrass({...common,style:'meadow',extent:4.91,distance:7.7,shortRange:true,
    height:.139,width:.012,root:0x183221,fresh:0x82a73b,dry:0xa87233,seedHeads:.009,
    clumping:.68,patchSize:1.04,clumpSize:.291,density:.495,
    densityAt(x,z){
      const trail=smoothstep(trailEdge(x,z),-.127,.31)
      return trail*(.81+.207*Math.sin(x*5.36-z*4.77))*(1-smoothstep(Math.max(Math.abs(x),Math.abs(z-.63)),3.79,4.83))
    },heightScaleAt:(x,z)=>.836+.519*Math.sin(4.137*x+z*2.51)**2}))
  add(createBiome({...common,biome:'primeval',extent:10.4,distance:15.1,density:1.04,
    standAt:quality?6.73:4.7,edgeAt:trailEdge,
    heightScaleAt:(x,z)=>.91+.241*Math.sin(.82*x-.31*z),
    moistureAt:(x,z)=>sat(.641+.175*Math.sin(.73*x+.37*z)+.127*Math.cos(z*.54+.73)),
    densityAt(x,z){
      const margin=Math.max(Math.abs(x)*.89,Math.abs(z-.63)*.92)
      return smoothstep(margin,3.54,4.81)
    }}))
  function stand(species,sites,perches,stretch){
    const roots=sites.map(([x,z,scale,yaw])=>({x,z,scale,yaw:yaw??tau*rng()}))
    const radius=plantCatalog[species].profile.clearance
    for(const {x,z,scale} of roots)planted.push({x,z,area:(.156+radius*scale*.813)**2})
    if(perches)roots.push(...ledges(support,perches))
    const layer=add(createWildPlant({...common,species,roots,distance:17,
      standAt:quality?9.8:6.9,windExposureAt:(x,z)=>.64+.24*Math.cos(x-.5*z)}))
    if(stretch)large.push({layer,height:plantCatalog[species].height,stretch})
  }
  stand('ostrichFern',[
    [-1.99,.485,1.54,2.83],[-1.703,1.98,.86,1.16],[-1.68,-3.96,1.14],
    [2.28,-.43,1.14],[3.57,3.56,1.09],[.36,-5.24,.816]
  ],[[-2.63,-3.03,.82,1.4],[2.628,-3.57,.82,1.1]],1.536)
  stand('royalFern',[
    [2.08,.14,1.18,1.79],[-2.87,3.17,.92],[-1.82,-2.14,.91],
    [.986,-3.21,.84],[3.686,-4.04,1.14]
  ],[[-1.31,-1.52,.912,.31]],1.43)
  stand('bracken',[
    [-2.7,.74,1.17],[2.89,2.43,1.31,1.417],[-3.73,-1.21,.917],
    [-1.3,-4.43,1.13],[2.77,-4.81,1.12],[-1.59,3.63,.793]
  ],[[-3.4,.51,.81,4.21]],1.422)
  stand('butterbur',[
    [1.844,2.082,1.167,1.356],[2.033,3.034,.868],[-1.714,2.817,.918],
    [-1.23,-1.61,1.047,2.03],[-1.472,-2.96,1.213],[-.64,-3.733,.97],
    [2.26,-1.559,.73],[1.377,-1.761,.729],[-2.41,3.504,.771]
  ],null,1.63)
  const whorls=[]
  for(const [x,z,size] of [[-1.11,.48,.74],[1.311,.392,1.038],[-2.21,-4.58,.953],[1.386,-3.39,.793],[.695,-.174,.918]]){
    for(let i=0;i<6;i++){
      const a=i*2.39+z,r=.196*Math.sqrt(i)
      whorls.push([x+r*Math.cos(a),z+r*Math.sin(a),(.612+.516*rng())*size])
    }
  }
  stand('giantHorsetail',whorls,null,1.36)
  const tongues=[]
  for(const [x,z] of [[-.987,1.76],[.71,1.17],[1.07,2.96],[-1.142,3.68],
    [-1.216,-.49],[.716,-2.12],[-.66,-3.21],[1.943,-2.66],[-2.72,2.98],[2.57,2.61]]){
    for(let i=0;i<3;i++){
      const a=i*2.39+x,r=.354*Math.sqrt(i)
      tongues.push([x+r*Math.cos(a),z+r*Math.sin(a),.515+.528*rng()])
    }
  }
  stand('hartsTongue',tongues,[
    [-1.49,2.76,.94,.18],[-1.901,2.8,.73,1.64],[-2.41,2.24,1.16,4.131],
    [-2.91,1.96,.98,2.24],[-3.031,1.191,1.02,3.12],[-1.28,1.384,.86,1.64],
    [2.2,1.67,.96,.53],[2.68,.971,1.08,1.86],[2.83,-.574,1.14,3.71],[2.03,-2.36,1.12,4.26],
    [1.74,-2.76,.824,3.65],[1.124,-2.05,.97,2.61],[.541,-2.26,.826,4.233],
    [.214,-1.937,1.07,.614],[-.32,-1.67,.83,.5],[-1.83,-1.611,1.161,1.75],
    [-2.05,-1.21,.91,.68],[-2.9,-.146,1.32,2.82],[-2.01,-2.41,.84,.21],
    [-1.57,-2.84,.85,1.25],[2.41,-3.175,.71,2.23],[1.776,-4.47,.74,4.63]
  ],1.13)

  stand('fiddlehead',[
    [-.813,1.343,3.49,-.268],[-.954,1.539,2.58,2.891],[-1.152,1.461,2.89,-.32],
    [.897,2.38,2.249,2.46],[1.071,2.436,2.696,2.98],[1.218,2.512,1.328,1.644]
  ],[[.777,-2.345,1.967,2.513],[-1.878,2.66,1.712,.136]],1.37)
  humus(group,assets,planted)

  function setScale(mode){
    for(const {layer,height,stretch} of large)layer.setHeight(height*(mode==='monumental'?stretch:1))
  }
  setScale(options.scale)
  return {group,setScale,
    update(camera,time,wind){for(const layer of layers)layer.update(camera,time,wind)},
    setGrowth(value){for(const layer of layers)layer.setGrowth(value)},
    setAge(value){for(const layer of layers)layer.setConditions({maturity:value})},
    setConditions(value){for(const layer of layers)layer.setConditions(value)},
    dispose(){
      group.removeFromParent()
      for(const field of layers)field.dispose()
      for(const asset of assets)asset.dispose()
      group.clear()
    }}
}
