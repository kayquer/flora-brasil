import * as T from 'three/webgpu'
import {createHedge,createWallPlant,random} from 'flora-brasil'
import {roseArch} from './arch.js'

const {smoothstep}=T.MathUtils
const gateWidth=2.014,back=-.393
const left=1.164,right=3.485,near=2.937,far=.617
const half=(right-left)/2,center=left+half,zMid=(near+far)/2,corner=.428
export const gardenViews={
  garden:{target:[.262,1.097,.326],eye:[3.309,3.349,8.52]},
  gate:{target:[-1.149,1.499,.157],eye:[-.912,1.67,1.014]},
  above:{target:[0,.16,.755],eye:[0,11.76,.94]}
}

// A single, static ground map keeps the model's contact edges readable.
// The path, planting beds and ambient shadow use the same plan as the hedges.
function ground(group,assets,seed){
  const n=768,span=10.4,rng=random(seed)
  const data=new Uint8Array(n*n*4)
  const grass=new T.Color(0x788249),pebble=new T.Color(0xc9ae87),soil=new T.Color(0x624528)
  const c=new T.Color()
  for(let j=0;j<n;j++){
    const z=span*(.5-(j+.5)/n)
    for(let i=0;i<n;i++){
      const x=Math.abs(span*((i+.5)/n-.5))
      const dx=Math.abs(x-center)-half+corner,dz=Math.abs(z-zMid)-half+corner
      const bed=Math.hypot(Math.max(0,dx),Math.max(0,dz))+Math.min(0,Math.max(dx,dz))-corner
      const hedge=Math.hypot(Math.max(gateWidth*.5-x,x-4.1,0),z-back)
      const jamb=Math.hypot(x-.916,Math.max(z,-.78-z,0))
      const clip=Math.abs(bed)-.159
      const specimen=Math.hypot(x-center,z-zMid)-.32
      const occlusion=Math.min(clip,hedge-.324,jamb-.078,specimen)
      const fold=.43*Math.sin(x*5.31+z*2.7)+.33*Math.sin(x*9-z*7.9)+.24*Math.cos(z*16.2-x*13.8)
      const noise=rng()+rng()-1
      const fade=1-smoothstep(Math.max(x,Math.abs(z)),4.36,5.19)
      const lane=Math.min(x-.887,(z<back?1:Math.max(bed-.421,-bed-.067)))
      const stone=1-smoothstep(lane+noise*.031,-.017,.02)
      c.copy(grass).lerp(pebble,stone).lerp(soil,1-smoothstep(bed,-.144,.063))
      const ao=.41+.59*smoothstep(occlusion,-.098,.177)
      c.multiplyScalar(ao*(.934+fade*(fold*(.117-.062*stone)+noise*(.17+.187*stone))))
      c.convertLinearToSRGB()
      const k=4*(i+n*j)
      data[k]=Math.round(255*c.r);data[k+1]=Math.round(255*c.g);data[k+2]=Math.round(255*c.b);data[k+3]=255
    }
  }
  const map=new T.DataTexture(data,n,n)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.anisotropy=4;map.needsUpdate=true
  const size=60
  map.repeat.setScalar(size/span)
  map.offset.setScalar((1-size/span)/2)
  const floor=new T.PlaneGeometry(size,size).rotateX(-Math.PI/2)
  const mat=new T.MeshStandardMaterial({map,roughness:.985})
  const mesh=new T.Mesh(floor,mat)
  mesh.receiveShadow=true
  mesh.position.y=-.002
  group.add(mesh)
  assets.push(floor,map,mat)
}

// Buffer attributes may share an interleaved array. Count the allocation
// once, and exclude the trellis, ground, textures and shadow passes.
function cost(geometry){
  const arrays=new Set(Object.values(geometry.attributes).map(a=>a.array))
  arrays.add(geometry.index.array)
  const triangles=Math.min(geometry.drawRange.count,geometry.index.count)/3
  return {bytes:[...arrays].reduce((n,a)=>n+a.byteLength,0),triangles}
}

export function buildGarden(options){
  const {age,quality,seed,growth,season,tier='auto'}=options
  let bloom=options.bloom??'pink'
  const common={quality,seed,growth,season,maturity:age,castShadow:!!quality,lod:tier}
  const group=new T.Group(),fields=[],assets=[],sizes=new WeakMap()
  const placements=[]
  const add=(create,layout)=>placements.push({create,layout})
  function refresh(rosesOnly=false){
    for(const [i,{create,layout}] of placements.entries()){
      const rose=create===createWallPlant
      if(rosesOnly&&!rose)continue
      const next=create({...common,...layout,...(rose?{bloom}:null)})
      fields[i]?.dispose()
      fields[i]=next
      group.add(next.group)
    }
  }
  // Two closed parterres flank the approach. A gap in a single yew run
  // fits the timber arch, whose clear opening is smaller than the gate.
  add(createHedge,{species:'yewHedge',width:.65,height:1.518,
    path:[[-4.1,back],[4.1,back]],gaps:[{segment:0,from:4.1-gateWidth*.5,to:4.1+gateWidth*.5}]})
  const clearanceAt=(x,y)=>Math.hypot(x,Math.max(0,y-1.48))-.84
  for(const sign of [-1,1]){
    add(createHedge,{width:.337,height:.418,cornerRadius:corner,closed:true,
      path:[[sign*left,near],[sign*right,near],[sign*right,far],[sign*left,far]]})
    const ball=sign<0
    add(createHedge,{shape:ball?'ball':'cone',species:'boxHedge',
      width:ball?1.18:.934,height:ball?1.14:1.509,center:[sign*center,zMid]})
    const path=[[sign*.936,0],[sign*.936,1.48]]
    for(let j=1;j<=10;j++){
      const a=j*Math.PI/18
      path.push([sign*.936*Math.cos(a),1.48+.936*Math.sin(a)])
    }
    add(createWallPlant,{species:'climbingRose',path,clearanceAt,
      seed:sign===-1?seed:seed+14,origin:[0,0,.006]})
  }
  refresh()
  ground(group,assets,seed)
  roseArch(group,assets)
  const totals={triangles:0,draws:0,bytes:0}
  return {group,totals,
    update(camera,time,wind){
      totals.triangles=totals.draws=totals.bytes=0
      for(const field of fields){
        field.update(camera,time,wind)
        for(const mesh of field.group.children){
          if(!mesh.visible)continue
          const g=mesh.geometry
          if(!sizes.has(g))sizes.set(g,cost(g))
          const {triangles,bytes}=sizes.get(g)
          totals.triangles+=triangles;totals.bytes+=bytes;totals.draws++
        }
      }
    },
    setTier(lod){common.lod=lod;refresh()},
    setBloom(value){bloom=value;refresh(true)},
    setGrowth(value){common.growth=value;for(const f of fields)f.setGrowth(value)},
    setAge(maturity){common.maturity=maturity;for(const f of fields)f.setConditions({maturity})},
    setConditions(change){Object.assign(common,change);for(const f of fields)f.setConditions(change)},
    dispose(){
      group.removeFromParent()
      for(const f of fields)f.dispose()
      for(const asset of assets)asset.dispose()
      group.clear()
    }}
}
