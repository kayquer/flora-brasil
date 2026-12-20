import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {createBiome,createCrop,biomeProfiles} from 'flora-brasil'
import {plantCatalog,getPlantData,getPlantMap,getPlantTemplate,getStandData,getBedPlan} from 'flora-brasil/geometry'

const pick=['tomato','bellPepper','bean','cucumber','pumpkin','gooseberry','blueberry','raspberry','fig','strawberry']
const lift=['carrot','beetroot','beet','potato']
const names=['vegetables','fruitGarden','rootBed']
const positions=(g,part)=>{
  const {organ,position}=g.attributes,out=[]
  for(let i=0;i<organ.length;i++)if(organ[i]===part)out.push(...position.subarray(i*3,i*3+3))
  return out
}
function clocks(s,lod,variant){
  const t=getPlantTemplate(s,{lod,seed:353,variant}),a=t.attributes.organ
  const values=new Set()
  if(lod==='near'||lod==='stand')assert.equal(new Set(t.index.array).size,a.count,s+' uses all vertices')
  for(let i=t.start;i<t.start+t.count;i++){
    const k=t.index.getX(i)
    if(a.getX(k)===4)values.add(a.getW(k))
  }
  return [...values].sort()
}

test('each fruit keeps its birth clock across all distances and vanishes on harvest',()=>{
  for(const s of pick){
    assert.equal(plantCatalog[s].profile.harvest,'pick')
    for(let i=0;i<3;i++){
      const full=clocks(s,'near',i)
      assert.ok(full.length>=2,s+' groups')
      for(const level of ['far','mid','stand'])assert.deepEqual(clocks(s,level,i),full,s+' '+level)
    }
    const pose={maturity:.86,variant:1,seed:351}
    const ripe=getPlantData(s,pose),bare=getPlantData(s,{...pose,fruit:0})
    assert.ok(positions(ripe,4).length>0,s)
    assert.equal(positions(bare,4).length,0,s)
    assert.deepEqual(positions(bare,1),positions(ripe,1),s+' leaves')
    assert.ok(ripe.material.fruitRoughness<ripe.material.roughness)
    assert.equal(positions(getPlantData(s,{season:'winter'}),4).length,0)
    assert.equal(positions(getPlantData(s,{maturity:0}),4).length,0)
    const budget=getPlantTemplate(s,{lod:'stand'}).count/3
    assert.ok(budget<=880,s+' stand '+budget)
    assert.ok(ripe.index.length/3<17000,s+' close budget')
  }
})

// The two draw ranges overlap on the common geometry. Measure the fine
// faces at their fully collapsed anchors, just before the range changes.
function foldedArea(template,start,end){
  const {hinge,anchor,position}=template.attributes
  function read(v,offset){
    const i=template.index.getX(offset)
    return v.fromBufferAttribute(hinge.getW(i)===2?anchor:position,i)
  }
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  let area=0
  for(let i=start;i<end;i+=3){
    read(a,i);read(b,i+1);read(c,i+2)
    area+=b.sub(a).cross(c.sub(a)).length()*.5
  }
  return area
}

test('fine surfaces replace their coarse hull and fold onto it before the draw switches',()=>{
  for(const species of ['tomato','bellPepper','bean','cucumber','blueberry','gooseberry','fig','strawberry',...lift]){
    const options={seed:713,underground:lift.includes(species)}
    const near=getPlantTemplate(species,{...options,lod:'near'})
    const mid=getPlantTemplate(species,{...options,lod:'mid'})
    const far=getPlantTemplate(species,{...options,lod:'far'})
    assert.ok(near.start>0&&near.start%3===0,species)
    assert.equal(near.start+near.count,near.index.count)
    assert.equal(mid.start,0)
    assert.equal(far.start,0)
    assert.ok(near.start<far.count&&far.count<=mid.count&&mid.count<near.count)
    const active=near.index.array.subarray(near.start)
    assert.equal(new Set(active).size,near.attributes.position.count)
    for(const i of mid.index.array.subarray(0,mid.count))assert.ok(mid.attributes.hinge.getW(i)<2)
    const coarse=foldedArea(near,0,near.start)
    const fine=foldedArea(near,mid.count,near.index.count)
    assert.ok(coarse>0&&Math.abs(fine/coarse-1)<.00001,species+' folded area')
    const plot=createCrop({...options,species,roots:[{x:0,z:0,variant:0}]})
    plot.update(eye(.93),0)
    const {geometry}=plot.group.children.find(m=>m.visible)
    assert.deepEqual(geometry.drawRange,{start:near.start,count:near.count},species)
    plot.dispose()
  }
})

test('fruit skins and leaves share one deterministic, independently owned map',()=>{
  for(const species of pick)assert.equal(getPlantData(species,{lod:'stand'}).material.map,'produce',species)
  const a=getPlantMap('produce'),b=getPlantMap('produce')
  assert.deepEqual(a.channels,['leaf veins','leaf relief','fruit streaks','cuticle pores'])
  assert.notEqual(a.data,b.data)
  assert.deepEqual(a.data,b.data)
  assert.equal(a.data.length,a.width*a.height*4)
  for(let c=0;c<4;c++){
    const values=new Set()
    for(let i=c;i<a.data.length;i+=4)values.add(a.data[i])
    assert.ok(values.size>32,a.channels[c])
  }
})

test('late flowers share their attachment and climbing crops clear the soil',()=>{
  for(const species of ['strawberry','bean','cucumber']){
    const late=getPlantData(species,{maturity:.82,growth:1})
    assert.ok(late.attributes.organ.includes(3),species+' flowers')
    assert.ok(late.attributes.organ.includes(4),species+' fruit')
    for(const lod of ['near','stand'])for(const variant of [0,1,2]){
      const raw=getPlantTemplate(species,{lod,variant,seed:327})
      const {organ,hinge,position}=raw.attributes
      const flowers=new Map()
      for(let i=0;i<organ.count;i++){
        const part=organ.getX(i)
        if(part===4||part===1)assert.ok(position.getY(i)>-.004,species+' above grade')
        if(part!==3)continue
        const birth=organ.getW(i)
        const center=[hinge.getX(i),hinge.getY(i),hinge.getZ(i)]
        if(flowers.has(birth))assert.deepEqual(center,flowers.get(birth))
        flowers.set(birth,center)
      }
    }
  }
})

test('cabbage leaves remain after cutting the head',()=>{
  const ready=getPlantData('cabbage'),cut=getPlantData('cabbage',{fruit:0})
  assert.ok(positions(ready,2).length>0)
  assert.equal(positions(cut,2).length,0)
  assert.ok(positions(cut,1).length>0)
  assert.deepEqual(positions(cut,1),positions(ready,1))
})

test('underground geometry is opt-in and shares the visible plant without duplicating tops',()=>{
  for(const s of lift){
    for(const lod of [...plantCatalog[s].lods,...(plantCatalog[s].stand?['stand']:[])]){
      const o={lod,variant:1,seed:713}
      const top=getPlantData(s,o),section=getPlantData(s,{...o,underground:true})
      assert.equal(top.material.storageMap,undefined)
      assert.equal(section.material.storageMap,'rootSkin')
      assert.equal(section.material.organs[10],'root')
      assert.equal(section.material.organs[11],'tuber')
      assert.ok(!top.attributes.organ.some(n=>n>=10))
      assert.ok(section.bounds.min[1]<-.1,s+' reaches below grade')
      assert.ok(section.attributes.organ.includes(s==='potato'?11:10))
      assert.deepEqual(positions(section,1),positions(top,1))
      assert.equal(getPlantData(s,{...o,underground:true,fruit:0}).index.length,0)
    }
  }
  const pixels=getPlantMap('rootSkin')
  assert.equal(pixels.data.length,pixels.width*pixels.height*4)
  assert.notEqual(pixels.data,getPlantMap('rootSkin').data)
  assert.throws(()=>getPlantData('bean',{underground:true}),/root crop/)
  assert.throws(()=>createCrop({species:'potato',underground:1}),/boolean/)
})

test('planting plans round-trip, isolate layout callbacks, and reserve every slot under a mask',()=>{
  const planted=new Set()
  for(const biome of names){
    const plan=getBedPlan({biome,seed:713})
    assert.deepEqual(JSON.parse(JSON.stringify(plan)),plan)
    assert.deepEqual(plan,getBedPlan({biome}))
    assert.equal(plan.rows.length,3)
    const cropped=getBedPlan({biome,densityAt:x=>+(x<0)})
    const different=getBedPlan({biome,seed:171})
    assert.notDeepEqual(different.roots,plan.roots)
    for(const [name,roots] of Object.entries(plan.roots)){
      planted.add(name)
      assert.ok(roots.length)
      assert.deepEqual(cropped.roots[name],roots.filter(r=>r.x<0))
      assert.ok(roots.every(r=>Math.abs(r.x)<plan.length/2&&r.scale>0&&r.vigor>=0&&r.vigor<=1))
    }
    for(const row of plan.rows)for(const {species,start,end,offset,count} of row.sections){
      const list=plan.roots[species].slice(offset,offset+count)
      assert.ok(list.every(r=>r.x>=start&&r.x<end&&Math.abs(r.z-row.z)<plan.rowSpacing*.1))
    }
    assert.ok(biomeProfiles[biome].height>0)
  }
  assert.deepEqual(planted,new Set([...pick,...lift,'cabbage']))
  for(const options of [{biome:'bad'},{length:0},{seed:1.9},{densityAt:true},{densityAt:()=>NaN},
    {rowSpacing:-1},{moistureAt:()=>1.1},{disturbanceAt:()=>-1},{heightScaleAt:()=>0}]){
    assert.throws(()=>getBedPlan(options))
  }
})

function eye(range){
  const camera=new PerspectiveCamera(66,1.8,.01,40)
  camera.position.set(0,range*.33,range)
  camera.lookAt(0,.35,0)
  camera.updateMatrixWorld()
  return camera
}
function visible(field){
  let count=0,triangles=0,draws=0
  field.group.traverseVisible(m=>{
    if(!m.isMesh)return
    count+=m.geometry.instanceCount
    triangles+=m.geometry.instanceCount*Math.min(m.geometry.index.count,m.geometry.drawRange.count)/3
    draws++
  })
  return {count,triangles,draws}
}

test('fixed roots share one draw per variant and change harvest without resampling terrain',()=>{
  const camera=eye(1.69)
  const roots=[{x:-.25,z:0,variant:0,fruit:0},{x:.25,z:0,variant:0}]
  for(const species of ['tomato','cabbage','potato','carrot']){
    const lifted=lift.includes(species)
    let probes=0
    const f=createCrop({species,roots,heightAt:()=>{probes++;return .035}})
    const pose=()=>{f.update(camera,.3);return visible(f)}
    const g=getStandData(species,{roots,lod:'near'})
    assert.equal(g.roots,lifted?1:2)
    assert.equal(pose().count,g.roots)
    const obj=f.group.children.find(m=>m.visible)
    const slot=obj.geometry.getAttribute('zone')
    for(const i of [1,0,1]){
      f.setFruitAt(0,i)
      assert.equal(pose().count,lifted?1+i:2)
      if(!lifted)assert.equal(slot.getY(0),i)
      assert.equal(visible(f).draws,1)
    }
    assert.equal(roots[0].fruit,0)
    f.setConditions({fruit:0})
    assert.equal(pose().count,lifted?0:2)
    f.setConditions({fruit:1})
    assert.equal(pose().count,2)
    assert.equal(probes,2)
    assert.throws(()=>f.setFruitAt(-1,0))
    assert.throws(()=>f.setFruitAt(0,1.1))
    f.dispose()
  }
  assert.throws(()=>getStandData('carrot',{roots:[{x:0,z:0,fruit:-1}]}))
  const crop=createCrop({species:'bean'})
  assert.throws(()=>crop.setFruitAt(0,0),/fixed/)
  crop.dispose()
})

test('per-root picking works in a single baked mesh and preserves the neighbour',()=>{
  const roots=[{x:0,z:0,variant:1,fruit:0},{x:2,z:0,variant:1}]
  const picked=getStandData('tomato',{roots})
  const kept=getStandData('tomato',{roots:roots.slice(1)})
  assert.deepEqual(positions(picked,4),positions(kept,4))
  const lifted=getStandData('potato',{roots,underground:true})
  const single=getStandData('potato',{roots:roots.slice(1),underground:true})
  assert.deepEqual(lifted,single)
})

test('distant beds reuse instance buffers and wind never triggers new placement',()=>{
  for(const biome of names){
    let sampled=0
    const f=createBiome({biome,heightAt:()=>{sampled++;return 0}})
    const positions=Object.values(f.plan.roots).flat()
    assert.equal(sampled,positions.length)
    const cam=eye(12)
    f.update(cam,0)
    const far=visible(f)
    assert.equal(far.count,positions.length)
    assert.ok(far.triangles<18000,biome+' distant cost '+far.triangles)
    assert.ok(far.draws<=Object.keys(f.plan.roots).length*3)
    const mesh=f.group.children[0].children.find(m=>m.visible)
    const buffer=mesh.geometry.getAttribute('root').data
    for(const [i,roots] of Object.values(f.plan.roots).entries()){
      const limit=Math.max(...[0,1,2].map(n=>roots.filter(r=>r.variant===n).length))
      for(const draw of f.group.children[i].children){
        const {instanceCount,attributes}=draw.geometry
        assert.ok(instanceCount<=attributes.root.data.count)
        assert.ok(attributes.root.data.count<=limit,'fixed capacity follows the layout')
      }
    }
    const version=buffer.version
    for(let i=0;i<20;i++)f.update(cam,i/60,.76)
    assert.equal(buffer.version,version)
    const species=Object.keys(f.plan.roots)[0]
    f.setFruitAt(species,0,0)
    f.update(cam,1.3)
    assert.equal(visible(f).count,far.count-(biome==='rootBed'?1:0))
    assert.equal(sampled,positions.length)
    f.setGrowth(0)
    f.update(cam,1.4)
    assert.equal(visible(f).count,0)
    f.setGrowth(1)
    f.setHeight(biomeProfiles[biome].height*.93)
    f.setConditions({season:'summer',maturity:.74,fruit:1})
    f.setFruitAt(species,0,1)
    f.update(cam,1.6)
    assert.deepEqual(visible(f),far)
    const r=positions[0]
    assert.equal(f.sample(r.x,r.z).cover,1)
    assert.throws(()=>f.setFruitAt('missing',0,1))
    f.dispose()
    assert.equal(f.group.children.length,0)
  }
  assert.throws(()=>createBiome({biome:'vegetables',underground:true}))
  const none=createBiome({biome:'rootBed',densityAt:()=>0})
  assert.equal(none.group.children.length,0)
  none.dispose()
})
