import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Box3, BoxGeometry, BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, Group, Matrix4, Mesh, MeshBasicMaterial,
  OrthographicCamera, PerspectiveCamera, PlaneGeometry, Raycaster, SphereGeometry, Vector3
} from 'three'
import {createSurfaceCover,createSurfaceProxy} from 'flora-brasil'
import {createSurfaceField, getSurfaceData, getPlantMap, surfaceProfiles} from 'flora-brasil/geometry'

const v=(...p)=>new Vector3(...p)
const area=(g)=>g.index.length/3
const close=(a,b,tolerance=1e-5)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`)
const plane=(w=1)=>new PlaneGeometry(w,w)
const mat=()=>new MeshBasicMaterial()
function cameraAt(position,target=[0,0,0]){
  const camera=new PerspectiveCamera(38,1,.005,200)
  camera.position.set(...position)
  camera.lookAt(...target)
  camera.updateMatrixWorld(true)
  return camera
}

test('clip a tiny rectangular study from large faces before sampling, retaining raycast IDs',()=>{
  const geometry=plane(1000)
  const bounds=new Box3(v(-.3,-.4,-1),v(.7,.5,1))
  const field=createSurfaceField({geometry,bounds,spacing:.072,maxVertices:1800,coverage:0})
  close(field.net.surfaceArea,.9)
  assert.ok(bounds.clone().expandByScalar(1e-6).containsBox(field.net.bounds))
  assert.equal(field.net.range.size,2)
  const mesh=new Mesh(geometry,mat())
  for(const [x,y] of [[-.19,-.31],[.63,.43],[.37,-.32]]){
    const hit=new Raycaster(v(x,y,1),v(0,0,-1)).intersectObject(mesh)[0]
    assert.ok(field.paint(hit.point,{radius:.117,faceIndex:hit.faceIndex})>0)
  }
  assert.equal(field.paint([1.5,0,0],{radius:.24,faceIndex:0}),0)
  assert.throws(()=>createSurfaceField({geometry,bounds:new Box3(v(0,0,1),v(2,2,2))}))
})

test('coincident front and back faces and point contacts stay separate',()=>{
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute([
    0,0,0, 1,0,0, 0,1,0, 1,1,0, 2,1,0, 1,2,0
  ],3))
  geometry.setIndex([0,1,2, 1,0,2, 2,1,3, 3,1,2, 3,4,5])
  const field=createSurfaceField({geometry,coverage:0,spacing:.15})
  assert.ok(field.paint([.3,.3,0],{faceIndex:0,radius:5})>0)
  field.advance(1)
  for(const id of [0,1,2,3,4]){
    const [start,end]=field.net.range.get(id)
    assert.ok(field.net.index.subarray(start,end).every(i=>(field.amount[i]>0)===(id===0||id===2)))
  }
})

test('the sampling window follows drawRange and rejects invalid geometry',()=>{
  const geometry=plane()
  geometry.setDrawRange(3,3)
  const field=createSurfaceField({geometry})
  close(field.net.surfaceArea,.5)
  assert.deepEqual([...field.net.range.keys()],[1])
  assert.equal(field.paint([0,0,0],{faceIndex:0}),0)
  assert.throws(()=>field.paint([0,0,0],{faceIndex:-1}))
  geometry.setDrawRange(0,2)
  assert.throws(()=>createSurfaceField({geometry}))
  geometry.setDrawRange(0,Infinity)
  geometry.attributes.position.setX(0,NaN)
  assert.throws(()=>createSurfaceField({geometry}))
  assert.throws(()=>createSurfaceField({geometry:plane(),matrix:new Matrix4().makeScale(1,0,1)}))
})

test('raw surface data is portable, bounded and independent for all six growth forms',()=>{
  const field=createSurfaceField({geometry:plane(),spacing:.062,coverage:1})
  const names=Object.keys(surfaceProfiles)
  assert.equal(names.length,6)
  for(const species of names){
    field.fill({species,coverage:1})
    const near=getSurfaceData(field,{lod:'near',maxTufts:96})
    const mid=getSurfaceData(field)
    const far=getSurfaceData(field,{lod:'far'})
    assert.deepEqual(near.index,mid.index)
    assert.deepEqual(near.attributes,mid.attributes)
    assert.ok(area(far)<area(mid)*.25)
    assert.equal(mid.tufts.length+far.tufts.length,0)
    assert.equal(near.tufts.length,1)
    const [batch]=near.tufts
    assert.equal(batch.species,species)
    assert.equal(batch.scientificName,surfaceProfiles[species].scientificName)
    assert.equal(batch.nameScope,surfaceProfiles[species].nameScope)
    assert.ok(batch.count>0&&batch.count<=96)
    assert.equal(batch.matrix.length,batch.count*16)
    assert.equal(batch.color.length,batch.count*3)
    const {template}=batch
    assert.ok(area(template)>0&&area(template)<=96)
    const a=v(),b=v(),c=v()
    for(let i=0;i<template.index.length;i+=3){
      a.fromArray(template.position,3*template.index[i])
      b.fromArray(template.position,3*template.index[i+1]).sub(a)
      c.fromArray(template.position,3*template.index[i+2]).sub(a)
      assert.ok(b.cross(c).lengthSq()>1e-21)
      assert.ok(b.dot(a.fromArray(template.normal,3*template.index[i]))>0)
    }
    for(const shape of [mid,far]){
      const {attributes,components}=shape,n=attributes.position.length/3
      for(const [key,data] of Object.entries(attributes)){
        assert.equal(data.length,n*components[key])
        assert.ok(data.every(Number.isFinite))
      }
      assert.ok(shape.index.every(i=>i<n))
      assert.ok(attributes.layer.every(x=>x>=0&&x<=1))
      for(let i=0;i<n;i++)close(a.fromArray(attributes.normal,3*i).length(),1)
    }
    assert.ok(batch.color.every(Number.isFinite)&&batch.matrix.every(Number.isFinite))
    const buffers=[near.index,...Object.values(near.attributes),batch.matrix,batch.color,...Object.values(template)].map(a=>a.buffer)
    const clone=structuredClone(near,{transfer:buffers})
    assert.equal(clone.tufts[0].species,species)
    assert.ok(field.net.position.byteLength>0&&field.net.index.byteLength>0)
  }
  assert.throws(()=>getSurfaceData(field,{lod:'tiny'}))
  assert.throws(()=>getSurfaceData(field,{maxTufts:-1}))
  assert.throws(()=>getSurfaceData(field,{detailDensity:Infinity}))
  assert.deepEqual(getSurfaceData(field,{lod:'near',maxTufts:0}).tufts,[])
  field.clear()
  const clear=getSurfaceData(field,{lod:'near'})
  assert.equal(clear.index.length,0)
  assert.equal(clear.tufts.length,0)
})

test('six-species map data is repeatable and has independent ownership',()=>{
  const map=getPlantMap('surface'),second=getPlantMap('surface')
  assert.equal(map.wrap,'repeat')
  assert.equal(map.format,'rgba8unorm')
  assert.equal(map.channels.length,4)
  assert.equal(map.width*map.height*4,map.data.length)
  assert.deepEqual(map.data,second.data)
  map.data[0]^=255
  assert.notEqual(map.data[0],second.data[0])
})

test('ray hits on a transformed and mirrored host are interpreted in metres',()=>{
  const root=new Group()
  const host=new Mesh(plane(1),mat())
  root.add(host)
  root.rotation.y=.614
  root.position.set(6,1,-7)
  host.position.set(1,-.3,1)
  host.scale.set(-2,.7,1.3)
  host.rotation.z=.246
  const p=host.localToWorld(v(.139,-.047,0))
  const n=v(0,0,1).transformDirection(host.matrixWorld)
  const hit=new Raycaster(p.clone().addScaledVector(n,1),n.clone().negate()).intersectObject(host)[0]
  assert.ok(hit)
  const input=hit.point.clone(),before=host.geometry.attributes.position.array.slice()
  const cover=createSurfaceCover({surface:host,spacing:.05,coverage:0,maxTufts:85})
  host.add(cover.group)
  close(cover.field.net.surfaceArea,1.4)
  assert.equal(cover.paint({...hit,object:root},{radius:.22}),0)
  assert.ok(cover.paint(hit,{radius:.22,species:'starMoss'})>0)
  assert.ok(hit.point.equals(input))
  const {net,amount}=cover.field
  let max=0,local
  for(let i=0;i<net.count;i++)if(amount[i]>0){
    local=v().fromArray(net.position,i*3)
    const world=cover.group.localToWorld(local.clone())
    max=Math.max(max,world.distanceTo(p))
    close(v().fromArray(net.normal,i*3).dot(n),1)
  }
  assert.ok(max>.15&&max<=.22001)
  assert.deepEqual(host.geometry.attributes.position.array,before)
  const mount=cover.group.localToWorld(local.clone())
  root.position.y+=1
  const next=cover.group.localToWorld(local.clone())
  close(next.y-mount.y,1)
  assert.ok(cover.paint(next,{mode:'scrape',radius:.1})>0)
  cover.dispose()
  assert.equal(host.children.length,0)
})

test('automatic tiers, inspection and culling leave simulation state alone',()=>{
  const host=new Mesh(new SphereGeometry(.5,16,10),mat())
  const cover=createSurfaceCover({surface:host,spacing:.06,maxTufts:370,coverage:.8,near:1.75,far:4,distance:11})
  host.add(cover.group)
  const {stats,field}=cover
  const snapshot=field.snapshot()
  const camera=cameraAt([0,0,2])
  cover.update(camera)
  assert.equal(stats.lod,'near')
  assert.ok(stats.tufts>0&&stats.tufts<370)
  assert.ok(stats.draws>1&&stats.draws<=7)
  const cost=stats.triangles
  const near=cover.group.children.find(c=>c.isInstancedMesh&&c.visible)
  const initial=near.instanceMatrix.version
  const revision=stats.updates
  cover.update(camera)
  assert.equal(near.instanceMatrix.version,initial)
  assert.equal(stats.updates,revision)
  const narrow=new OrthographicCamera(-.02,.02,.02,-.02,.01,10)
  narrow.position.set(0,0,2);narrow.lookAt(0,0,0)
  cover.update(narrow)
  assert.ok(stats.triangles<cost)
  assert.equal(stats.updates,revision)
  cover.update(cameraAt([0,0,3]))
  assert.equal(stats.lod,'mid')
  assert.equal(stats.draws,1)
  assert.equal(stats.tufts,0)
  assert.ok(stats.triangles<cost)
  const mid=stats.triangles
  cover.update(cameraAt([0,0,6]))
  assert.equal(stats.lod,'far')
  assert.equal(stats.draws,1)
  assert.ok(stats.triangles<mid)
  for(const cam of [cameraAt([0,0,16]),cameraAt([0,0,2],[0,0,3])]){
    cover.update(cam)
    assert.equal(stats.lod,'hidden')
    assert.equal(stats.draws+stats.triangles,0)
    assert.ok(cover.group.children.every(o=>!o.visible))
  }
  cover.setLOD('near')
  cover.update(cameraAt([0,0,6]))
  assert.equal(stats.lod,'near')
  cover.setDebug('moisture')
  cover.update(camera)
  assert.equal(stats.lod,'mid')
  assert.equal(stats.triangles,field.net.index.length/3)
  assert.deepEqual(field.snapshot(),snapshot)
  cover.setDebug()
  cover.clear()
  cover.update(camera)
  assert.equal(stats.draws,0)
  cover.setDebug('coverage')
  cover.update(camera)
  assert.equal(stats.draws,1)
  cover.setDebug()
  field.restore(snapshot)
  cover.setGrowth(0)
  cover.update(camera)
  assert.equal(stats.lod,'hidden')
  cover.setGrowth(1)
  cover.update(camera)
  assert.equal(stats.triangles,cost)
  assert.equal(new Raycaster(v(0,0,2),v(0,0,-1)).intersectObject(cover.group).length,0)
  assert.throws(()=>cover.setLOD('high'))
  assert.throws(()=>cover.setDebug('other'))
  let disposed=0,original=0
  host.geometry.addEventListener('dispose',()=>original++)
  host.material.addEventListener('dispose',()=>original++)
  const meshes=cover.group.children.slice()
  for(const o of meshes)o.geometry.addEventListener('dispose',()=>disposed++)
  cover.dispose();cover.dispose();cover.update(camera)
  assert.equal(cover.paint([0,0,0]),0)
  assert.equal(disposed,meshes.length)
  assert.equal(original+host.children.length+cover.group.children.length,0)
})

test('climate, abrasion and removal affect thickness and colour in distinct ways',()=>{
  const geometry=plane()
  const field=createSurfaceField({geometry,coverage:0,spacing:.05,species:'cushionMoss',wetness:1})
  field.paint([0,0,0],{radius:.42})
  const get=()=>getSurfaceData(field,{lod:'near',maxTufts:700})
  const wet=get(),state=field.snapshot()
  const at=Math.max(...wet.attributes.layer.filter((_,i)=>!(i%4)))
  assert.ok(at>.4)
  field.paint([0,0,0],{radius:.42,mode:'wear'})
  const worn=get()
  assert.deepEqual(field.amount,state.amount)
  assert.ok(worn.tufts[0].count<wet.tufts[0].count)
  assert.ok(Math.max(...worn.attributes.position.filter((_,i)=>i%3===2))<Math.max(...wet.attributes.position.filter((_,i)=>i%3===2)))
  field.restore(state)
  field.setConditions({drought:1,wetness:0})
  assert.notDeepEqual(get().attributes.color,wet.attributes.color)
  field.restore(state)
  field.paint([0,0,0],{radius:1.5,mode:'scrape'})
  assert.equal(get().index.length,0)
  assert.equal(field.coverage(),0)
  assert.equal(field.paint([0,0,0],{radius:.3,mode:'wear'}),0)
})

test('disposing one cover leaves a second cover on the same host intact',()=>{
  const surface=new Mesh(new BoxGeometry(.5,.4,.35),mat()),camera=cameraAt([0,0,1])
  const a=createSurfaceCover({surface,lod:'mid'}),b=createSurfaceCover({surface,lod:'mid'})
  surface.add(a.group,b.group)
  a.update(camera);b.update(camera)
  a.dispose()
  b.fill({species:'goldenLichen',coverage:.98})
  b.update(camera)
  assert.equal(b.stats.draws,1)
  const group=b.group
  b.dispose()
  assert.equal(group.parent,null)
  assert.throws(()=>createSurfaceCover({surface:new Group()}))
  assert.throws(()=>createSurfaceCover({surface,near:4,far:3}))
})

test('a static proxy flattens visible primitives and preserves the lab scale on the original asset',()=>{
  const model=new Group(),a=new Mesh(plane(.5),mat()),b=new Mesh(plane(.5),mat())
  const hidden=new Mesh(plane(26),mat())
  hidden.visible=false
  a.position.x=-.25;b.position.x=.25;b.scale.x=-1
  model.add(a,b,hidden)
  model.position.set(1,2,-3)
  model.scale.setScalar(1.7)
  const geometry=b.geometry
  const mesh=createSurfaceProxy(model)
  assert.equal(mesh.parent,null)
  assert.equal(mesh.geometry.attributes.position.count,12)
  assert.equal(mesh.material.visible,false)
  assert.equal(b.geometry,geometry)
  assert.throws(()=>createSurfaceProxy(model,{maxTriangles:3}),/budget/)
  assert.throws(()=>createSurfaceProxy(new Group()))
  model.add(mesh)
  const matrix=new Matrix4().makeScale(2,2,2)
  const cover=createSurfaceCover({surface:mesh,matrix,coverage:0})
  mesh.add(cover.group)
  const {field}=cover
  close(field.net.surfaceArea,2)
  assert.ok(field.net.normal.every((x,i)=>i%3!==2||x>.999))
  const hit=new Raycaster(v(.97,2,-2),v(0,0,-1)).intersectObject(mesh)[0]
  assert.ok(hit)
  assert.ok(cover.paint(hit,{radius:.26,species:'featherMoss'})>0)
  assert.ok(field.amount.some((x,i)=>x>0&&field.net.position[i*3]>.05))
  const prepared=createSurfaceCover({surface:mesh,field})
  mesh.add(prepared.group)
  assert.ok(prepared.group.matrix.equals(cover.group.matrix))
  prepared.dispose()
  cover.dispose()
  mesh.geometry.dispose();mesh.material.dispose()
})

test('closed, irregular lab supports keep their face winding under mixed relief',async()=>{
  const {mossHabitat}=await import('../lab/moss-habitats.js')
  const a=v(),b=v(),c=v(),before=v(),after=v()
  for(const kind of ['stone','root','wall']){
    const data=mossHabitat(kind)
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(data.position,3))
    geometry.setIndex(new Uint16BufferAttribute(data.index,1))
    const field=createSurfaceField({geometry,spacing:.034,coverage:.534})
    const {index,adjacent}=field.net
    assert.equal(index.length,adjacent.length,'closed triangulation')
    for(const thickness of [1,1.7]){
      const {attributes}=getSurfaceData(field,{thickness})
      function faceNormal(out,t,points){
        a.fromArray(points,3*index[t])
        b.fromArray(points,3*index[t+1]).sub(a)
        c.fromArray(points,3*index[t+2]).sub(a)
        return out.crossVectors(b,c)
      }
      for(let i=0;i<index.length;i+=3){
        faceNormal(before,i,attributes.root)
        faceNormal(after,i,attributes.position)
        assert.ok(before.dot(after)>0,kind+' inverted face '+i/3)
      }
    }
  }
})

test('spread is independent of the frame rate and never crosses a zero-density strip',()=>{
  const geometry=plane(1.3)
  const habitatAt=x=>({density:Math.abs(x)<.066?0:1,moisture:.89,cavity:.55})
  const make=()=>createSurfaceField({geometry,spacing:.05,coverage:0,habitatAt})
  const a=make(),b=make()
  for(const field of [a,b])field.paint([-.29,0,0],{radius:.12,species:'starMoss'})
  const seeded=a.amount.filter(x=>x>0).length
  for(let i=0;i<180;i++)a.advance(1/30)
  for(let i=0;i<360;i++)b.advance(1/60)
  assert.deepEqual(a.snapshot(),b.snapshot())
  assert.ok(a.amount.filter(x=>x>0).length>seeded)
  assert.ok(a.amount.every((x,i)=>a.net.position[3*i]<-.066||x===0))
  assert.equal(a.paint([0,0,0],{radius:.052}),0)
})

test('coarse projection conserves area-weighted biomass across edits',()=>{
  const field=createSurfaceField({geometry:new SphereGeometry(.6,21,17),spacing:.061})
  const {coarseIndex,position}=field.net
  const p=v(),a=v(),b=v()
  for(let pass=0;pass<3;pass++){
    const far=getSurfaceData(field,{lod:'far'})
    let mass=0
    for(let i=0;i<coarseIndex.length;i+=3){
      const x=coarseIndex[i],y=coarseIndex[i+1],z=coarseIndex[i+2]
      p.fromArray(position,3*x)
      a.fromArray(position,3*y).sub(p)
      b.fromArray(position,3*z).sub(p)
      const m=far.attributes.layer
      mass+=a.cross(b).length()*(m[4*x]+m[4*y]+m[4*z])/6
    }
    close(mass/field.net.surfaceArea,field.coverage())
    field.paint([0,.6,0],{radius:.55,mode:pass?'scrape':'wear'})
    field.advance(.4)
  }
})

test('a zero shoot budget skips the near pass without altering the underlying field',()=>{
  const geometry=plane()
  const cover=createSurfaceCover({geometry,maxTufts:0,coverage:.68})
  const camera=cameraAt([0,0,1.3])
  cover.update(camera)
  assert.equal(cover.stats.lod,'mid')
  assert.equal(cover.stats.draws,1)
  assert.equal(cover.stats.tufts,0)
  const coverage=cover.stats.coverage
  cover.dispose()
  assert.equal(cover.stats.draws,0)
  assert.equal(cover.field.coverage(),coverage)
})
