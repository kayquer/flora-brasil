import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, PlaneGeometry, BoxGeometry,
  Raycaster, Vector3
} from 'three'
import {createSurfaceField,surfaceProfiles} from 'flora-brasil/geometry'

const plane=(size=4)=>{
  const geometry=new PlaneGeometry(size,size)
  geometry.rotateX(-Math.PI/2)
  return geometry
}

const make=(options={})=>createSurfaceField({geometry:plane(),spacing:.22,maxVertices:12000,...options})

function pointAt(net,i){
  return Array.from(net.position.slice(i*3,i*3+3))
}

function closest(net,target=[0,0,0],accept=()=>true){
  let best=-1,distance=Infinity
  for(let i=0;i<net.count;i++){
    if(!accept(i))continue
    const dx=net.position[i*3]-target[0],dy=net.position[i*3+1]-target[1],dz=net.position[i*3+2]-target[2]
    const d=dx*dx+dy*dy+dz*dz
    if(d<distance){best=i;distance=d}
  }
  assert.notEqual(best,-1)
  return best
}

function shells(net,start){
  const distance=new Int32Array(net.count).fill(-1),queue=[start]
  distance[start]=0
  for(let q=0;q<queue.length;q++){
    const i=queue[q]
    for(let k=net.offset[i];k<net.offset[i+1];k++){
      const j=net.adjacent[k]
      if(distance[j]<0){distance[j]=distance[i]+1;queue.push(j)}
    }
  }
  return distance
}

function splitAndLayeredSheets(){
  const geometry=new BufferGeometry(),position=[],uv=[]
  const triangles=[
    [[-1,-1],[0,1],[0,-1]], [[-1,-1],[-1,1],[0,1]],
    [[0,-1],[1,1],[1,-1]], [[0,-1],[0,1],[1,1]]
  ]
  for(const y of [0,.025])for(let f=0;f<triangles.length;f++){
    const tri=triangles[f]
    for(let c=0;c<3;c++){
      const [x,z]=tri[c]
      position.push(x,y,z)
      // Each triangle owns an unrelated UV island, as at a hard UV seam.
      uv.push(c===1?1:0,c===2?1:0)
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(position,3))
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  return geometry
}

test('surface sampling is seeded and habitat inputs shape ecological masks',()=>{
  const geometry=plane()
  const habitatAt=(x,y,z)=>({
    density:x<0?.85:.35,
    moisture:z>0?.95:.2,
    shade:x<0?.9:.1,
    cavity:z<0?.7:.15,
    wear:x>1?.6:0
  })
  const options={geometry,spacing:.24,seed:4312,coverage:.43,habitatAt}
  const a=createSurfaceField(options),b=createSurfaceField({...options,geometry:plane()})
  assert.deepEqual(a.net.position,b.net.position)
  assert.deepEqual(a.net.index,b.net.index)
  assert.deepEqual(a.sites.mask,b.sites.mask)
  assert.deepEqual(a.sites.kind,b.sites.kind)
  assert.deepEqual(a.amount,b.amount)
  assert.ok(Object.isFrozen(surfaceProfiles))
  assert.ok(surfaceProfiles.cushionMoss.height>surfaceProfiles.silverLichen.height)

  const bare=createSurfaceField({geometry:plane(),spacing:.24,habitatAt:()=>({density:0})})
  assert.ok(Array.from(bare.sites.potential).every(value=>value===0))
  assert.ok(Array.from(bare.amount).every(value=>value===0))
  assert.ok(a.sites.wear.some(value=>value>0))
})

test('a concrete brush paints a bounded footprint across a coarse plane',()=>{
  const field=make({coverage:0,seed:17}),radius=.66
  const painted=field.paint(new Vector3(0,0,0),{radius,species:'cushionMoss'})
  const touched=[]
  for(let i=0;i<field.net.count;i++)if(field.amount[i]>0){
    const x=field.net.position[i*3],y=field.net.position[i*3+1],z=field.net.position[i*3+2]
    touched.push(Math.hypot(x,z))
    assert.ok(Math.abs(y)<1e-6)
    assert.ok(Math.hypot(x,z)<=radius+1e-5)
  }
  assert.equal(painted,touched.length)
  assert.ok(touched.length>25)
  assert.ok(Math.max(...touched)>radius*.72)
})

test('a raycast face index confines painting to the picked side of a thin slab',()=>{
  const geometry=new BoxGeometry(2,.1,2),mesh=new Mesh(geometry,new MeshBasicMaterial())
  mesh.updateMatrixWorld(true)
  const hit=new Raycaster(new Vector3(0,1,0),new Vector3(0,-1,0)).intersectObject(mesh)[0]
  assert.ok(hit)
  assert.ok(hit.face.normal.y>.99)
  const field=make({geometry,coverage:0,spacing:.18})
  const changed=field.paint(hit.point,{faceIndex:hit.faceIndex,radius:.38,species:'goldenLichen'})
  const painted=[]
  for(let i=0;i<field.net.count;i++)if(field.amount[i]>0)painted.push(field.net.position[i*3+1])
  assert.ok(changed>0)
  assert.ok(painted.length>0)
  assert.ok(painted.every(y=>Math.abs(y-.05)<1e-6))
})

test('UV-split triangles share growth while a nearby detached sheet stays isolated',()=>{
  const field=make({geometry:splitAndLayeredSheets(),spacing:.18,coverage:0})
  assert.ok(field.net.range.has(0))
  assert.ok(field.net.range.has(2))
  field.paint([0,0,0],{faceIndex:0,radius:1.28,species:'featherMoss'})
  let crossedSeam=0,detached=0
  for(let i=0;i<field.net.count;i++)if(field.amount[i]>0){
    const x=field.net.position[i*3],y=field.net.position[i*3+1]
    if(Math.abs(y)<1e-6&&x>.2)crossedSeam++
    if(Math.abs(y-.025)<1e-6)detached++
  }
  assert.ok(crossedSeam>0)
  assert.equal(detached,0)
})

test('fixed-tenth updates ignore dt partitioning and spread at most one graph edge per step',()=>{
  const a=make({coverage:0,seed:91}),b=make({coverage:0,seed:91})
  const seed=closest(a.net)
  const point=pointAt(a.net,seed)
  assert.equal(a.paint(point,{radius:.001,species:'cushionMoss'}),1)
  assert.equal(b.paint(point,{radius:.001,species:'cushionMoss'}),1)
  const distance=shells(a.net,seed)
  assert.equal(Array.from(a.amount).filter(value=>value>0).length,1)

  a.advance(.1,{spread:1000,recovery:0})
  b.advance(.05,{spread:1000,recovery:0})
  b.advance(.05,{spread:1000,recovery:0})
  assert.deepEqual(a.snapshot(),b.snapshot())
  assert.ok(Array.from(a.net.adjacent.slice(a.net.offset[seed],a.net.offset[seed+1]),j=>a.amount[j]).some(value=>value>0))
  for(let i=0;i<a.net.count;i++)if(distance[i]>1)assert.equal(a.amount[i],0)
})

test('wet conditions sustain a moss colony better than drought',()=>{
  const wet=make({coverage:.56,species:'cushionMoss',seed:219})
  const dry=make({coverage:.56,species:'cushionMoss',seed:219})
  assert.deepEqual(wet.amount,dry.amount)
  wet.setConditions({wetness:1,drought:0,shade:.65})
  dry.setConditions({wetness:0,drought:1,shade:.65})
  wet.advance(2,{spread:0,recovery:0})
  dry.advance(2,{spread:0,recovery:0})
  assert.ok(wet.coverage()>dry.coverage())
})

test('wear temporarily dims intact cover, while scraping removes biomass and wear recovers',()=>{
  const clean=make({coverage:.72,species:'cushionMoss',seed:322})
  const worn=make({coverage:.72,species:'cushionMoss',seed:322})
  const scraped=make({coverage:.72,species:'cushionMoss',seed:322})
  const center=pointAt(clean.net,closest(clean.net,[0,0,0],i=>clean.amount[i]>.05))
  const original=clean.amount.slice()
  worn.paint(center,{radius:.24,strength:.8,mode:'wear'})
  scraped.paint(center,{radius:.24,strength:.8,mode:'scrape'})
  assert.deepEqual(worn.amount,original)
  assert.ok(worn.damage.some(value=>value>0))
  assert.ok(scraped.damage.some(value=>value>0))
  assert.ok(scraped.amount.some((value,i)=>value<original[i]))
  assert.ok(worn.coverage()<clean.coverage())
  assert.ok(scraped.coverage()<clean.coverage())
  const wornCoverage=worn.coverage()
  worn.advance(.1,{spread:0,recovery:100})
  scraped.advance(.1,{spread:0,recovery:100})
  assert.ok(Array.from(worn.damage).every(value=>value===0))
  assert.ok(Array.from(scraped.damage).every(value=>value===0))
  assert.ok(worn.coverage()>wornCoverage)
  assert.ok(scraped.amount.some((value,i)=>value<worn.amount[i]))
})

test('restore is validated atomically and invalid geometry, brushes and budgets fail clearly',()=>{
  const field=make({seed:781})
  const state=field.snapshot()
  field.restore(state)
  assert.deepEqual(field.snapshot(),state)

  const before=field.snapshot()
  const wrongSize={...state,amount:state.amount.slice(1)}
  assert.throws(()=>field.restore(wrongSize),/size mismatch/i)
  const badAmount={...state,amount:state.amount.slice()}
  badAmount.amount[0]=1.01
  assert.throws(()=>field.restore(badAmount))
  const badSpecies={...state,species:state.species.slice()}
  badSpecies.species[0]=Object.keys(surfaceProfiles).length
  assert.throws(()=>field.restore(badSpecies),/species/i)
  assert.throws(()=>field.restore({...state,remainder:.1}),/remainder/i)
  assert.deepEqual(field.snapshot(),before)

  assert.throws(()=>make({spacing:0}))
  assert.throws(()=>make({maxVertices:2}))
  assert.throws(()=>createSurfaceField({geometry:plane(),spacing:.2,maxVertices:3}),/budget/i)
  assert.throws(()=>make().paint([0,0,0],{radius:0}))
  assert.throws(()=>make().paint([0,0,0],{mode:'spread'}),/mode/i)
  assert.throws(()=>make({seed:1.5}),/seed/i)
})
