import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera} from 'three'
import {createWildPlant,createBiome,windowBoxLayout,biomeProfiles} from 'flora-brasil'

function look(distance){
  const c=new PerspectiveCamera(55,1.8,.01,65)
  c.position.set(0,.69,distance);c.lookAt(0,.34,0);c.updateMatrixWorld()
  return c
}

function placed(field){
  const result=[]
  field.group.traverseVisible(mesh=>{
    if(!mesh.geometry)return
    const a=mesh.geometry.attributes.root
    if(!a)return
    for(let i=0;i<mesh.geometry.instanceCount;i++){
      result.push({x:a.getX(i),y:a.getY(i),z:a.getZ(i),scale:a.getW(i),id:mesh.name})
    }
  })
  return result.sort((a,b)=>a.x-b.x)
}

test('explicit roots survive both sides of the detail transition with no terrain resampling',()=>{
  let reads=0
  const roots=Array.from({length:9},(_,i)=>({x:(i-4)*.33,z:0,yaw:.41*i,scale:.93,variant:i%3}))
  const field=createWildPlant({species:'lavender',distance:18,standAt:9,roots,
    surfaceAt(x,z,target){reads++;target.height=.1*x;target.normal.set(-.1,1,0)}})
  assert.equal(reads,roots.length)
  assert.ok(field.hasRootNear(.33,0,.03)&&!field.hasRootNear(.5,0,.04))
  const visible=d=>{field.update(look(d),d);return placed(field)}
  const start=visible(3),far=visible(12)
  assert.equal(start.length,roots.length)
  assert.equal(far.length,roots.length)
  for(const [i,p] of far.entries()){
    assert.match(p.id,/stand/)
    assert.equal(p.x,start[i].x)
    assert.equal(p.y,start[i].y)
    assert.equal(p.scale,start[i].scale)
    assert.ok(Math.abs(p.y-.1*p.x)<1e-6)
  }
  for(const d of [7.4,8.2,9,10,10.6]){
    const sample=visible(d)
    assert.equal(new Set(sample.map(p=>p.x)).size,roots.length)
    assert.ok(sample.length<=2*roots.length)
  }
  assert.equal(visible(9).length,2*roots.length)
  assert.equal(visible(19).length,0)
  assert.deepEqual(visible(3),start)
  assert.equal(reads,roots.length)
  field.dispose()
  assert.throws(()=>createWildPlant({standAt:-2}))
})

test('the planter fits shallow soil, points out of the box and contains just one accent',()=>{
  const {width,depth,roots}=windowBoxLayout({seed:41})
  assert.deepEqual(windowBoxLayout({seed:41}).roots,roots)
  assert.equal(roots.nasturtium.length,1)
  for(const [key,items] of Object.entries(roots)){
    assert.ok(items.length>0)
    for(const root of items){
      assert.ok(Math.abs(root.x)<width*.5&&Math.abs(root.z)<depth*.5)
      assert.ok(Math.cos(root.yaw)>.91)
      assert.equal(root.z<0,key==='uprightGeranium')
    }
  }
  const field=createBiome({biome:'windowBox',seed:41,width})
  field.update(look(2),0)
  assert.equal(placed(field).length,Object.values(roots).flat().length)
  field.setConditions({season:'winter'})
  field.update(look(2),1)
  assert.equal(placed(field).length,0)
  field.dispose()
})

test('moisture, traffic, stream flow and bed gaps control the plant mix',()=>{
  const wet=createBiome({biome:'hayfield',moisture:1})
  const dry=createBiome({biome:'hayfield',moisture:0})
  assert.equal(dry.sample(.1,0).greatBurnet,0)
  assert.equal(wet.sample(.1,0).oxeyeDaisy,0)
  assert.ok(wet.sample(.1,0).greatBurnet>0&&dry.sample(.1,0).oxeyeDaisy>0)
  const floor=createBiome({biome:'vineFloor',rowSpacing:2.25})
  assert.equal(floor.sample(2.25,1).grapeHyacinth,0)
  assert.ok(floor.sample(0,1).grapeHyacinth>0)
  floor.setConditions({season:'summer'})
  assert.equal(floor.sample(0,1).grapeHyacinth,0)
  const bed=createBiome({biome:'cottage',edgeAt:x=>x,width:1.75})
  for(const species of biomeProfiles.cottage.species){
    assert.equal(bed.sample(-.12,0)[species],0)
    assert.equal(bed.sample(1.81,0)[species],0)
  }
  const water=createBiome({biome:'backwater',extent:3,waterLevel:.25,edgeAt:x=>x,
    heightAt:()=>-.7,flowAt:(x,z)=>z<0?1:0,channelAt:x=>x+1.79})
  water.update(look(3.2),0)
  const islands=placed(water).filter(p=>p.id.startsWith('duckweed'))
  assert.ok(islands.length>2)
  assert.ok(islands.every(p=>p.y===.25&&p.x<-.17&&p.z>=0&&p.x+1.79>.247))
  const wood=createBiome({biome:'springWood'})
  for(const name of ['wildGarlic','woodAnemone','fiddlehead'])assert.ok(wood.sample(0,0)[name]>0)
  wood.setConditions({season:'summer'})
  for(const name of ['wildGarlic','woodAnemone','fiddlehead'])assert.equal(wood.sample(0,0)[name],0)
  assert.ok(wood.sample(0,0).woodFern>0)
  for(const f of [wet,dry,floor,bed,water,wood])f.dispose()
})

test('the pond reserves open water, shares lily sites and keeps the waterline above the bed',()=>{
  const names=biomeProfiles.pond.species
  const depthAt=x=>Math.max(0,-x*.47)
  const water=createBiome({biome:'pond',seed:288,extent:4.7,distance:11,edgeAt:x=>x,density:1.16,
    flowers:1.38,waterLevel:.25,standAt:false,depthAt,channelAt:x=>x+3.46,flowAt:(x,z)=>z< -2.29?.8:0})
  const roots=()=>{
    const all=placed(water)
    return names.map(name=>all.filter(t=>t.id.startsWith(name+' ')))
  }
  water.update(look(4.9),0)
  const groups=roots()
  for(const [index,list] of groups.entries())assert.ok(list.length,names[index])
  const lily=groups.slice(0,2).flat(),smaller=groups.slice(2,5).flat()
  for(const p of [...lily,...smaller]){
    assert.equal(p.y,.25)
    assert.ok(p.x<-.19&&p.x+3.46>.18&&p.z>=-2.29)
    for(const q of lily){
      if(p===q)continue
      const gap=Math.hypot(p.x-q.x,p.z-q.z)
      assert.ok(gap>=(lily.includes(p)?.783:.528)-1e-6)
    }
  }
  for(const p of groups.slice(5).flat())assert.ok(Math.abs(p.y-(.25-depthAt(p.x)))<1e-6)
  assert.ok(lily.every(p=>p.x+3.46>.48&&depthAt(p.x)>.19))
  water.setConditions({season:'winter'})
  water.update(look(4.9),1)
  assert.equal(roots().slice(0,5).flat().length,0)
  water.setConditions({season:'summer'})
  water.update(look(4.9),2)
  assert.deepEqual(roots(),groups)
  water.dispose()

  const invalid=createBiome({biome:'pond',depthAt:()=>-.1})
  assert.throws(()=>invalid.sample(0,0),/depthAt/)
  invalid.dispose()
})
