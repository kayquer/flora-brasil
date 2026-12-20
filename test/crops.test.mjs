import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,OrthographicCamera,PerspectiveCamera,Vector3} from 'three/webgpu'
import {createCrop,cropProfiles,createGrass,createGrassWind,createWildflowers,createMarginProfile} from 'flora-brasil'
import {fieldState,tileKeyFor} from '../src/foliage.js'
import {plantShape} from '../src/plants.js'

const species=Object.keys(cropProfiles)
function overhead(span=8){
  const c=new OrthographicCamera(-span,span,span,-span,.01,100)
  c.position.set(0,15,0)
  c.up.set(0,0,-1)
  c.lookAt(0,0,0)
  return c
}
function snapshot(plot){
  const seen=new Set(),rows=[]
  for(const mesh of plot.group.children){
    if(!mesh.visible)continue
    const g=mesh.geometry,{root}=g.attributes
    assert.ok(g.instanceCount>0&&g.instanceCount<=root.count)
    assert.equal(root.data.stride,12)
    assert.equal(g.drawRange.start,0)
    assert.ok(g.drawRange.count<=g.index.count)
    for(let i=0;i<g.instanceCount;i++){
      const p=new Vector3().fromBufferAttribute(root,i)
      assert.ok(g.boundingBox.containsPoint(p))
      assert.ok(g.boundingSphere.containsPoint(p))
      const id=p.x+','+p.z
      assert.ok(!seen.has(id),'Tile boundary duplicate at '+id)
      seen.add(id)
      const row=Array.from(root.array.subarray(i*12,i*12+12))
      assert.ok(row.every(Number.isFinite))
      rows.push(row)
    }
  }
  return rows.sort((a,b)=>a[0]-b[0]||a[2]-b[2])
}

test('templates keep ordered, finite detail tiers and the expected organs',()=>{
  assert.deepEqual(species,['maize','wheat','barley','rapeseed','sunflower','potato','beet','oats','rye','flax','buckwheat',
    'spelt','einkorn','emmer','millet','foxtailMillet','triticale','sorghum',
    'fieldBean','pea','lentil','lupin','alfalfa','sainfoin','vetch','crimsonClover','soybean',
    'tobacco','hemp','mustard','phacelia','oilRadish','woad','madder','weld','fullersTeasel',
    'jerusalemArtichoke','corncockle','charlock','hops','stubble'])
  for(const name of [...species,'wildflowers'])for(let variant=0;variant<3;variant++){
    const {attributes:a,index,ranges}=plantShape(name,variant)
    assert.ok(ranges[0]>0&&ranges[1]>ranges[0]&&ranges[2]>ranges[1])
    assert.equal(ranges.length,name==='maize'?4:3)
    assert.equal(ranges.at(-1),index.count)
    assert.equal(new Set(Object.values(a).map(attr=>attr.data)).size,1)
    for(const attr of Object.values(a)){
      assert.equal(attr.count,a.position.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
    const parts=new Set()
    for(let i=0;i<index.count;i++){
      const v=index.getX(i)
      assert.ok(v<a.position.count)
      assert.equal(a.hinge.getW(v),ranges.findIndex(end=>i<end))
      parts.add(a.organ.getX(v))
      assert.ok(a.organ.getW(v)<=.81)
      const n=new Vector3().fromBufferAttribute(a.normal,v).length()
      assert.ok(Math.abs(n-1)<1e-5)
    }
    for(const part of [0,1])assert.ok(parts.has(part))
    if(cropProfiles[name]?.cereal||['maize','rapeseed','sunflower','stubble'].includes(name))assert.ok(parts.has(2))
    if(name==='wildflowers')assert.ok(!parts.has(2))
    const blooms=cropProfiles[name]?.blooms||['rapeseed','wildflowers','sunflower','flax','buckwheat','potato'].includes(name)
    assert.equal(parts.has(3),blooms)
    assert.equal(parts.has(4),blooms)
    assert.equal(parts.has(5),['barley','wheat','rye','spelt','einkorn','emmer','foxtailMillet','triticale'].includes(name))
    assert.equal(parts.has(6),name==='maize')
    assert.equal(parts.has(7),name==='maize')
  }
})

test('row spacing, signed tile borders and partial edge rows agree with the planting lattice',()=>{
  for(const jitter of [0,1]){
    const extent=3.12,row=.137,pitch=.093
    const field=createCrop({extent,seed:905,rowSpacing:row,spacing:pitch,jitter,
      heightAt:(x,z)=>.4*x-.08*z,
      heightScaleAt:(x,z)=>z<-.91?0:1.3,
      densityAt:(x,z)=>Math.abs(x-.21)>.25?1:0,
      heightVariation:0,windExposureAt:x=>x>0?1.2:.17})
    field.update(overhead(),0)
    const actual=snapshot(field)
    assert.ok(actual.length>1100)
    for(const [x,y,z,h,c,s,v,r,exposure,end] of actual){
      assert.ok(Math.abs(x)<=extent&&Math.abs(z)<=extent&&z>=-.91&&Math.abs(x-.21)>.25)
      assert.ok(Math.abs(.4*x-.08*z-y)<1e-5)
      assert.equal(h,Math.fround(1.3))
      assert.ok(Math.abs(c*c+s*s-1)<1e-6&&v>=0&&v<=1&&r>=0&&r<=1)
      assert.equal(exposure,x>0?1:Math.fround(.17))
      assert.ok(Math.hypot(x,z)<end+.002)
      if(!jitter)for(const [p,space] of [[x,row],[z,pitch]]){
        assert.ok(Math.abs((p/space-Math.floor(p/space))-.5)<1e-5)
      }
    }
    field.dispose()
  }
})

test('a full close plot contains every row and stalk exactly once',()=>{
  const field=createCrop({species:'wheat',extent:1.5,rowSpacing:.15,spacing:.05,jitter:0})
  field.update(overhead(),0)
  assert.equal(snapshot(field).length,20*60)
  field.dispose()
})

test('season, growth and wind do not reseed or upload plants in a fixed view',()=>{
  const camera=overhead()
  const wind=createGrassWind(.8,.3)
  for(const name of species){
    let visits=0
    const plot=createCrop({species:name,extent:3.74,seed:99,heightAt:()=>{visits++;return 0}})
    plot.update(camera,0)
    const before=snapshot(plot)
    // A mature hop bine has a three-metre alley.
    assert.ok(before.length>(name==='hops'?10:150),name)
    const initial=visits,versions=()=>plot.group.children.map(m=>m.geometry.attributes.root.data.version)
    const data=versions()
    for(let i=1;i<=5;i++){
      plot.setConditions({wetness:i/5,maturity:1-i/5,drought:i/8})
      plot.setGrowth(.1+.18*i)
      plot.update(camera,i/60,wind.advance(1/60,-.3,.55),{x:.22,z:.25,strength:.89},'surface')
      assert.deepEqual(versions(),data)
    }
    assert.deepEqual(snapshot(plot),before)
    assert.equal(visits,initial)
    plot.setHeight(cropProfiles[name].height*1.35)
    plot.setGrowth(0)
    plot.update(camera,1)
    assert.equal(snapshot(plot).length,0)
    plot.setGrowth(1)
    plot.update(camera,2)
    assert.deepEqual(snapshot(plot),before)
    plot.dispose()
  }
})

test('camera rotation, changing aspect, transformed parents and tile recycling preserve plant identity',()=>{
  const camera=new PerspectiveCamera(55,.55,.01,75)
  const plot=createCrop({species:'barley',extent:500,seed:51,distance:11})
  camera.position.set(0,1.3,1)
  camera.lookAt(0,.84,-3)
  plot.update(camera,0)
  const front=snapshot(plot)
  assert.ok(front.length>800)
  camera.lookAt(0,.84,5)
  plot.update(camera,0)
  const back=snapshot(plot)
  assert.ok(back.some(p=>p[2]>9)&&!front.some(p=>p[2]>9))
  camera.aspect=2.1
  camera.updateProjectionMatrix()
  plot.update(camera,0)
  assert.ok(snapshot(plot).length>back.length)
  const rig=new Group()
  rig.add(plot.group,camera)
  rig.position.set(40,7,-33)
  rig.rotation.y=.72
  rig.scale.setScalar(1.65)
  camera.aspect=.55
  camera.updateProjectionMatrix()
  camera.rotation.y=0
  camera.rotation.z=0
  camera.rotation.x=-Math.atan((1.3-.84)/4)
  for(let i=1;i<=30;i++){
    camera.position.set(i*4.9,1.3,-i*3.2)
    plot.update(camera,i)
  }
  camera.position.set(0,1.3,1)
  plot.update(camera,50)
  assert.deepEqual(snapshot(plot),front)
  assert.ok(plot.group.children.length<22)
  let disposed=0
  for(const m of plot.group.children)m.geometry.addEventListener('dispose',()=>disposed++)
  const size=plot.group.children.length
  plot.dispose()
  plot.dispose()
  plot.update(camera,51)
  assert.equal(disposed,size)
  assert.equal(plot.group.parent,null)
  assert.equal(plot.group.children.length,0)
})

test('conditions validate atomically, distinguish wet straw and stress, and retain omitted values',()=>{
  const state=fieldState(new Group(),[1,0],.72,{wetness:.85,drought:.66,maturity:.91})
  const read=()=>[state.u.wet.value,state.u.stress.value,state.u.ripe.value]
  assert.deepEqual(read(),[.85,.66,.91])
  assert.throws(()=>state.setConditions({wetness:.24,maturity:2}),RangeError)
  assert.deepEqual(read(),[.85,.66,.91])
  state.setConditions({drought:.1})
  assert.deepEqual(read(),[.85,.1,.91])
  for(const factory of [createCrop,createGrass]){
    for(const key of ['wetness','drought','maturity']){
      assert.throws(()=>factory({[key]:NaN}),TypeError)
      const patch=factory({[key]:0})
      assert.throws(()=>patch.setConditions({[key]:-.01}),RangeError)
      assert.throws(()=>patch.setConditions({[key]:1.01}),RangeError)
      patch.dispose()
    }
  }
})

test('invalid crop settings are rejected and a zero mask produces no draw',()=>{
  for(const settings of [{species:'missing'},{species:'toString'},{height:0},{jitter:2},{rowSpacing:0},
    {spacing:-1},{density:-1},{distance:0},{growth:-1},{heightVariation:2},{windExposureAt:.2}]){
    assert.throws(()=>createCrop(settings))
  }
  const empty=createCrop({extent:2,densityAt:()=>0})
  empty.update(overhead(),1)
  assert.equal(empty.group.children.length,0)
  empty.dispose()
})

test('only husks curl, kernel rows collapse into the cob and drop out of distant draws',()=>{
  const shape=plantShape('maize')
  const {organ,hinge,curl,position}=shape.attributes
  let moving=0,kernels=0
  for(let i=0;i<organ.count;i++){
    const travel=new Vector3().fromBufferAttribute(curl,i).length()
    if(travel>1e-5){
      assert.equal(organ.getX(i),6)
      assert.ok(travel<.148)
      moving++
    }
    if(organ.getX(i)===7){
      assert.equal(hinge.getW(i),3)
      const p=new Vector3().fromBufferAttribute(position,i)
      assert.ok(p.distanceTo(new Vector3().fromBufferAttribute(hinge,i))<.008)
      kernels++
    }
  }
  assert.ok(moving>90&&kernels>500)
  const field=createCrop({species:'maize',extent:1.9,jitter:0,heightVariation:0,maturity:.2,
    densityAt:(x,z)=>Math.abs(x-.37)<.02&&Math.abs(z-.1125)<.02?1:0})
  const cam=new PerspectiveCamera(50,1.3,.01,55)
  const visible=()=>field.group.children.find(m=>m.visible).geometry
  cam.position.set(.37,1.18,.73)
  cam.lookAt(.37,1.18,.1)
  field.update(cam,0)
  assert.equal(visible().drawRange.count,shape.ranges[2])
  const data=visible().attributes.root.data,version=data.version
  field.setConditions({maturity:1})
  field.update(cam,0)
  assert.equal(visible().drawRange.count,shape.ranges[3])
  assert.equal(visible().attributes.root.data,data)
  assert.equal(data.version,version)
  field.setGrowth(.4)
  field.update(cam,0)
  assert.equal(visible().drawRange.count,shape.ranges[2])
  field.setGrowth(1)
  cam.position.z=2.33
  field.update(cam,0)
  assert.equal(visible().drawRange.count,shape.ranges[2])
  cam.position.set(.37,5,.73)
  cam.lookAt(.37,1.18,.1)
  field.update(cam,0)
  assert.equal(visible().drawRange.count,shape.ranges[2])
  field.dispose()
})

test('one signed edge places the path, verge and crop and respects an external mask',()=>{
  const edgeAt=(x,z)=>x-.4*Math.sin(z)
  const h=createMarginProfile({edgeAt,coverAt:(_,z)=>z<0?0:1})
  for(const field of [h.grass,h.wildflowers,h.crop]){
    assert.equal(field.densityAt(-2,1),0)
    for(const x of [0,1,2,4])assert.equal(field.densityAt(x,-1),0)
  }
  assert.equal(h.crop.densityAt(1,1),0)
  assert.ok(h.grass.densityAt(1,1)>0)
  assert.ok(h.wildflowers.densityAt(1,1)>0)
  assert.equal(h.grass.densityAt(4,1),0)
  assert.equal(h.wildflowers.densityAt(4,1),0)
  assert.equal(h.crop.densityAt(4,1),1)
  assert.equal(h.sample(.4*Math.sin(1),1).distance,0)
  let calls=0
  const path=createMarginProfile({coverAt:()=>{calls++;return 1}})
  for(const field of [path.crop,path.grass,path.wildflowers]){
    assert.equal(field.densityAt(-1,0),0)
  }
  assert.equal(calls,0,'The path should reject candidates before sampling terrain cover')
  const dry=createMarginProfile({moistureAt:()=>.1,disturbanceAt:()=>.95})
  const wet=createMarginProfile({moistureAt:()=>1,disturbanceAt:()=>.95})
  assert.equal(wet.wildflowers.densityAt(1,0),0)
  assert.ok(wet.grass.densityAt(1,0)>dry.grass.densityAt(1,0))
  assert.ok(wet.grass.heightScaleAt(1,0)>dry.grass.heightScaleAt(1,0))
  assert.ok(dry.sample(1,0).poppy>0)
  assert.equal(createMarginProfile({disturbanceAt:()=>0}).sample(1,0).poppy,0)
})

test('flower communities keep their roots, species and instance buffers through changes of weather and detail',()=>{
  const cam=overhead(),h=createMarginProfile()
  function plots(quality=1,density=1){
    const field=createWildflowers({extent:6,quality,...h.wildflowers,
      densityAt:(x,z)=>density*h.wildflowers.densityAt(x,z)})
    field.update(cam,0)
    const first=snapshot(field)
    const ids=new Map(),buffers=[]
    assert.equal(field.group.userData.scientificName,undefined)
    for(const m of field.group.children){
      const botanical={Poppy:'Papaver rhoeas',Cornflower:'Centaurea cyanus',Chamomile:'Matricaria chamomilla'}
      assert.equal(m.userData.scientificName,botanical[m.name])
      assert.equal(m.geometry.userData.scientificName,botanical[m.name])
      const g=m.geometry,{root}=g.attributes
      buffers.push([root.data,root.data.version])
      for(let i=0;i<g.instanceCount;i++){
        const x=root.getX(i),z=root.getZ(i)
        assert.ok(x>0&&x<h.width+.6)
        ids.set(x+','+z,m.name)
      }
    }
    assert.equal(ids.size,first.length)
    field.setGrowth(.41)
    field.setConditions({wetness:.73,maturity:.99,drought:.28})
    field.update(cam,20,.8)
    assert.deepEqual(snapshot(field),first)
    for(const [data,version] of buffers)assert.equal(data.version,version)
    field.dispose()
    return ids
  }
  const full=plots()
  assert.deepEqual(new Set(full.values()),new Set(['Poppy','Cornflower','Chamomile']))
  assert.deepEqual(plots(),full)
  for(const sparse of [plots(0),plots(1,.4)]){
    assert.ok(sparse.size>45&&sparse.size<full.size)
    for(const [id,name] of sparse)assert.equal(name,full.get(id))
  }
})

test('custom flower weights can suppress plants and reserve areas for one species',()=>{
  const cam=overhead()
  const field=createWildflowers({extent:2,mixAt:x=>x<0?{cornflower:1}:null})
  field.update(cam,0)
  assert.ok(snapshot(field).length>20)
  for(const m of field.group.children)assert.equal(m.name,'Cornflower')
  for(const [x] of snapshot(field))assert.ok(x<0)
  field.dispose()
  assert.throws(()=>createMarginProfile({width:0}),/width/)
  assert.throws(()=>createMarginProfile({moistureAt:3}),/moistureAt/)
  assert.throws(()=>createMarginProfile({edgeAt:()=>NaN}).sample(0,0),/edgeAt/)
  assert.throws(()=>createWildflowers({mixAt:1}),/mixAt/)
  for(const value of [-1,NaN,Infinity,'poppy']){
    const bad=createWildflowers({extent:1,mixAt:()=>({poppy:value})})
    assert.throws(()=>bad.update(cam,0),/weights/)
    bad.dispose()
  }
})

test('wide stands stream the same survivors as a fresh view at every distance band',()=>{
  const c=new PerspectiveCamera(54,1.65,.025,90)
  const field=()=>createCrop({species:'rapeseed',seed:714,extent:2048,distance:45,quality:0,
    densityAt:(x,z)=>.7+.2*Math.cos(.22*x-.14*z),heightAt:(x,z)=>.3*Math.sin(.41*x+.23*z)})
  const moving=field()
  for(const x of [0,2.501,7.499,-9.6,18.1,100,0]){
    const fresh=field()
    c.position.set(x,1.44,x*.35)
    c.lookAt(x+2,1,x*.35-5)
    moving.update(c,1)
    fresh.update(c,1)
    const a=snapshot(moving),b=snapshot(fresh)
    assert.equal(a.length,b.length)
    assert.ok(a.length>250)
    for(let i=0;i<a.length;i++)assert.deepEqual(a[i],b[i])
    fresh.dispose()
  }
  moving.dispose()
})

test('tile keys stay distinct at both ends of a bounded field',()=>{
  for(const limit of [2,47453132,47453133,1e9]){
    const key=tileKeyFor(limit),edge=[-limit,-limit+1,limit-2,limit-1]
    const ids=edge.flatMap(x=>edge.map(z=>key(x,z)))
    assert.equal(new Set(ids).size,16)
    if(limit<47453133)assert.ok(ids.every(Number.isSafeInteger))
  }
})

test('large fixed batches match per-root culling on slopes and after a harvest',()=>{
  const roots=Array.from({length:48},(_,i)=>({
    x:-3.71+(i%8)*1.06,z:-2.65+Math.floor(i/8)*1.06,variant:0,scale:.72+(i%5)*.07
  }))
  const make=roots=>createCrop({species:'potato',roots,distance:36,heightAt:(x,z)=>.14*x-.07*z})
  const field=make(roots),parts=[make(roots.slice(0,24)),make(roots.slice(24))]
  const side=new PerspectiveCamera(35,1.3,.12,8),top=overhead(1.3)
  for(const c of [side,top])for(const x of [-3.1,.29,3.8]){
    c.position.x=x
    if(c===side){c.position.set(x,1.6,4.3);c.lookAt(x-.12,.62,.48)}
    field.update(c,0)
    for(const part of parts)part.update(c,0)
    const expected=parts.flatMap(snapshot).sort((a,b)=>a[0]-b[0]||a[2]-b[2])
    assert.ok(expected.length>0&&expected.length<roots.length)
    assert.deepEqual(snapshot(field),expected)
  }
  for(const part of parts)part.dispose()
  const camera=overhead(9)
  field.update(camera,0)
  const before=snapshot(field),removed=Math.fround(roots[20].x),row=Math.fround(roots[20].z)
  assert.equal(before.length,roots.length)
  field.setFruitAt(20,0)
  field.update(camera,0)
  assert.deepEqual(snapshot(field),before.filter(([x,,z])=>x!==removed||z!==row))
  field.setFruitAt(20,1)
  field.update(camera,0)
  assert.deepEqual(snapshot(field),before)
  field.dispose()
})

test('lattice guards survive full jitter and queries ignore hidden roots and view changes',()=>{
  const camera=overhead(4)
  for(const name of species){
    const plot=createCrop({species:name,extent:2.81,jitter:1,seed:91,densityAt:x=>x<1?1:0})
    plot.update(camera,0)
    const points=snapshot(plot)
    let last=0
    const r=plot.clearance
    assert.ok(r>0&&r<=cropProfiles[name].spacing)
    // Sweep only within the active band of x, never all pairs.
    for(let i=0;i<points.length;i++){
      const [x,,z]=points[i]
      while(last<i&&points[last][0]<x-r)last++
      for(let j=last;j<i;j++)assert.ok((x-points[j][0])**2+(z-points[j][2])**2>=(r-.00001)**2)
      if((i&31)===0)assert.ok(plot.hasRootNear(x,z,r*.2))
    }
    plot.setGrowth(0)
    plot.update(camera,2)
    assert.ok(plot.hasRootNear(points[0][0],points[0][2],.01))
    assert.ok(!plot.hasRootNear(1.7,-.15,.36))
    plot.dispose()
  }
  assert.throws(()=>createCrop({clearance:-1}),/clearance/)
})
