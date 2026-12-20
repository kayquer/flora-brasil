import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Group,Vector3} from 'three'
import {createBiome,createWildPlant,createWallPlant,sampleClimberPath} from 'flora-brasil'
import {getPlantTemplate} from 'flora-brasil/geometry'

function camera(x=0,y=.38,z=1.6){
  const c=new PerspectiveCamera(55,1.77,.01,60)
  c.position.set(x,y,z);c.lookAt(0,.15,0);c.updateMatrixWorld()
  return c
}

function visible(group){
  const list=[]
  group.traverseVisible(mesh=>{if(mesh.isMesh)list.push(mesh)})
  return list
}

test('mown ground cover keeps its seeded roots and allocated pages for the full cycle',()=>{
  const c=camera(),surface=(x,z)=>.013*x+.01*z
  for(const species of ['daisy','whiteClover','plantain','dandelion']){
    let calls=0
    const f=createWildPlant({species,extent:2,distance:4,heightAt(x,z){calls++;return surface(x,z)}})
    f.update(c,0,.51)
    const meshes=visible(f.group),count=calls
    assert.ok(count>0&&meshes.length>0)
    const data=meshes.map(m=>[m.geometry,m.geometry.attributes.root.data.version])
    for(const growth of [0,.001,.35,.87,1]){
      f.setGrowth(growth,.022)
      f.setConditions({maturity:1-growth})
      f.update(c,growth,.9,{x:0,z:0,radius:.4,strength:1})
      const rest=visible(f.group)
      assert.equal(rest.length,meshes.length)
      for(const [i,m] of rest.entries()){
        assert.equal(data[i][0],m.geometry)
        assert.equal(data[i][1],m.geometry.attributes.root.data.version)
        const roots=m.geometry.attributes.root
        for(let j=0;j<m.geometry.instanceCount;j++){
          assert.ok(Math.abs(roots.getY(j)-surface(roots.getX(j),roots.getZ(j)))<1e-6)
        }
      }
    }
    assert.equal(calls,count)
    assert.throws(()=>f.setGrowth(0,-1))
    f.dispose();f.dispose()
  }
})

test('placement masks distinguish trampled paths, pasture, flowering verges, dry and wet ground',()=>{
  const road=createBiome({biome:'pasture',edgeAt:(x,z)=>x,densityAt:(x,z)=>z<0?0:1})
  for(const key of ['grass','dandelion','whiteClover','plantain','daisy']){
    assert.equal(road.sample(-1,1)[key],0)
    assert.equal(road.sample(1,-1)[key],0)
    assert.ok(road.sample(.8,1)[key]>0)
  }
  const verge=createBiome({biome:'verge',edgeAt:x=>x,width:1.55})
  for(const key of ['chicory','yarrow','wildCarrot','mullein','bugloss']){
    assert.equal(verge.sample(-.12,0)[key],0)
    assert.equal(verge.sample(1.81,0)[key],0)
    assert.ok(verge.sample(.87,.86)[key]>0)
  }
  const bank=createBiome({biome:'wetland',edgeAt:x=>x,moistureAt:x=>x<0?.95:.53})
  assert.ok(bank.sample(-.17,.54).cattail>0)
  assert.equal(bank.sample(.27,.54).cattail,0)
  assert.equal(bank.sample(-.17,.54).sedge,0)
  assert.ok(bank.sample(.27,.54).sedge>0)
  const woods=createBiome({biome:'woodland',moistureAt:x=>x>0?.71:.11})
  assert.ok(woods.sample(.3,1).woodFern>0)
  assert.equal(woods.sample(-.3,1).woodFern,0)
  for(const f of [road,verge,bank,woods])f.dispose()
})

test('short pasture leaves room for plantain and dandelion crowns across species',()=>{
  const field=createBiome({biome:'pasture',extent:2,distance:4,seed:331,density:1.75,flowers:2})
  const c=camera(.18,.48,1.8)
  field.update(c,0,.41)
  const roots=name=>{
    const stand=field.group.children.find(layer=>layer.name==='Understory · '+name)
    const points=[]
    for(const mesh of visible(stand)){
      const buffer=mesh.geometry.attributes.root
      for(let i=0;i<mesh.geometry.instanceCount;i++)points.push([buffer.getX(i),buffer.getZ(i)])
    }
    assert.ok(points.length>2,name+' visible')
    return points
  }
  const plantain=roots('plantain'),dandelion=roots('dandelion')
  const separated=(first,second,minimum)=>{
    for(const [a,b] of first)for(const [x,z] of second){
      assert.ok(Math.hypot(x-a,z-b)>=minimum-1e-6)
    }
  }
  separated(dandelion,plantain,.094)
  for(const name of ['whiteClover','daisy']){
    const small=roots(name)
    separated(small,dandelion,.066)
    separated(small,plantain,.063)
  }
  field.dispose()
})

test('community terrain and distribution probes are cached under stationary cameras',()=>{
  for(const biome of ['pasture','verge','woodland','wetland']){
    const c=camera(.45,.72,1.51)
    let probes=0
    const f=createBiome({biome,extent:3,quality:0,heightAt(){probes++;return .01}})
    f.update(c,0,.5)
    const count=probes
    assert.ok(count>0&&visible(f.group).length>0)
    for(let i=1;i<=5;i++){
      f.setConditions({wetness:i/5,maturity:i/5})
      f.update(c,i*.033,.62)
    }
    assert.equal(probes,count)
    f.dispose()
    assert.equal(visible(f.group).length,0)
  }
  assert.throws(()=>createBiome({biome:'pasture',disturbance:2}))
  assert.throws(()=>createBiome({biome:'wetland',moistureAt:1}))
  assert.throws(()=>createWildPlant({species:'houseVine'}))
})

const arch=[[-1,0],[-1,1.71],[-.98,2.18],[-.56,2.59],[.04,2.76],[.71,2.59],[1.2,2.3]]
test('wall paths preserve end anchors, measured pitch and rounded corners',()=>{
  const before=structuredClone(arch)
  const {length,samples}=sampleClimberPath(arch,.085)
  assert.deepEqual(arch,before)
  assert.deepEqual(samples[0].toArray(),[-1,0,0])
  assert.deepEqual(samples.at(-1).toArray(),[1.2,2.3,0])
  assert.ok(length>4.1&&length<6)
  for(let i=1;i<samples.length;i++){
    const step=samples[i].distanceTo(samples[i-1])
    assert.ok(step>.068&&step<.086)
  }
  assert.equal(sampleClimberPath([[0,0],[0,0],[0,1]]).length,1)
  for(const bad of [[],[[0,0],[0,0]],[[0,0],[1,0],[0,0]],[[0,0],[0,NaN]]]){
    assert.throws(()=>sampleClimberPath(bad))
  }
})

test('climbers follow a relief surface and retain branches and fruit at all three LODs',()=>{
  for(const species of ['ivy','virginiaCreeper','houseVine']){
    for(let variant=0;variant<3;variant++){
      let topology
      for(const lod of ['far','mid','near']){
        const depthAt=(x,y)=>.012*Math.sin(2*x+3*y)
        const raw=getPlantTemplate(species,{path:arch,depthAt,seed:259,variant,lod})
        const form=[raw.shootCount,raw.bunchCount,raw.leafCount,raw.pathLength]
        if(topology)assert.deepEqual(form,topology)
        topology=form
        assert.equal(raw.bunchCount>0,species==='houseVine')
        assert.ok(raw.leafCount>20)
        const p=raw.attributes.position
        for(let i=0;i<p.count;i++){
          assert.ok(p.getZ(i)>=depthAt(p.getX(i),p.getY(i))-.0001)
        }
      }
    }
  }
})

test('a rotated wall owns its root frame and switches meshes without resampling the guide',()=>{
  const owner=new Group(), c=camera(2,1.4,1.6)
  let probes=0
  const p=createWallPlant({species:'houseVine',origin:[1,0,0],normal:[1,0,0],path:arch,
    depthAt(){probes++;return 0}})
  owner.add(p.group)
  const count=probes
  assert.ok(count>0)
  assert.ok(new Vector3(0,0,1).applyQuaternion(p.group.quaternion).distanceTo(new Vector3(1,0,0))<1e-6)
  p.update(c,0)
  assert.equal(visible(owner).length,1)
  assert.match(visible(owner)[0].name,/near/)
  c.position.set(13,1.4,2);c.lookAt(1,1,0)
  p.update(c,1)
  assert.equal(visible(owner).length,1)
  assert.match(visible(owner)[0].name,/far/)
  p.setGrowth(0);p.update(c,2);assert.equal(visible(owner).length,0)
  assert.equal(probes,count)
  p.dispose();p.dispose();assert.equal(owner.children.length,0)
  assert.throws(()=>createWallPlant({normal:[0,1,0]}))
  assert.throws(()=>createWallPlant({species:'daisy'}))
  assert.throws(()=>createWallPlant({species:'stonecrop',path:arch}))
})
