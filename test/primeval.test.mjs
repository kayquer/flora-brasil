import test from 'node:test'
import assert from 'node:assert/strict'
import {Line3,OrthographicCamera,Vector3} from 'three'
import {biomeProfiles,createBiome,createWildPlant,random} from 'flora-brasil'
import {greatFernShape} from '../src/great-ferns.js'
import {helpers,plantBuilder} from '../src/plants.js'
import {plantCatalog,getPlantData,getPlantTemplate,getPlantMap,getStandData} from 'flora-brasil/geometry'

const names=['ostrichFern','royalFern','bracken','butterbur','giantHorsetail','hartsTongue']
const forest=biomeProfiles.primeval

function overhead(){
  const view=new OrthographicCamera(-12,12,12,-12,.01,60)
  view.position.set(0,6,0)
  view.up.set(0,0,-1)
  view.lookAt(0,0,0);view.updateMatrixWorld()
  return view
}

function placed(group,stand){
  const found=[]
  group.traverseVisible(mesh=>{
    if(!mesh.geometry)return
    if(stand!==undefined&&mesh.name.includes(' stand ')!==stand)return
    const a=mesh.geometry.attributes.root
    for(let i=0;i<mesh.geometry.instanceCount;i++)found.push([a.getX(i),a.getY(i),a.getZ(i)])
  })
  return found.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2])
}

test('the six woodland growth forms keep their full envelope at stand distance',()=>{
  assert.deepEqual(forest.species,names)
  for(const name of names){
    const info=plantCatalog[name]
    assert.equal(info.group,'primeval')
    assert.ok(info.stand)
    for(const seed of [0,615])for(let variant=0;variant<info.variants;variant++){
      const options={variant,seed}
      const near=getPlantData(name,{...options,lod:'near'})
      const stand=getPlantData(name,{...options,lod:'stand'})
      const mid=getPlantTemplate(name,{...options,lod:'mid'}).count
      const far=getPlantTemplate(name,{...options,lod:'far'}).count
      const count=near.index.length
      assert.ok(count>mid&&mid>far&&far>stand.index.length)
      assert.ok(count<=3*15000&&stand.index.length<count*.21,name+' triangle budget')
      assert.ok(Math.abs(near.bounds.max[1]-stand.bounds.max[1])<.11,name+' height')
      for(const axis of [0,2])for(const edge of ['min','max']){
        assert.ok(Math.abs(near.bounds[edge][axis]-stand.bounds[edge][axis])<.195,name+' lateral reach')
      }
      assert.ok(near.bounds.min[1]<=0&&near.bounds.min[1]>-.05)
    }
  }
})

test('fern forks meet their parent stem on its rendered spans',()=>{
  const p=new Vector3()
  for(const name of ['bracken','ostrichFern','royalFern'])for(let variant=0;variant<3;variant++){
    const b=plantBuilder(name),stems=[],stalk=b.stalk
    b.stalk=(path,...args)=>{
      const base=path[0]
      if(base.y>0){
        assert.ok(stems.some(s=>s.closestPointToPoint(base,true,p).distanceToSquared(base)<1e-12),
          name+' has a detached branch')
      }
      for(let i=1;i<path.length;i++)stems.push(new Line3(path[i-1],path[i]))
      stalk(path,...args)
    }
    greatFernShape(name,b,random(615+variant),helpers,variant,false)
    assert.ok(stems.length>0)
  }
})

test('broad leaf maps have separate filtered vein and margin masks',()=>{
  for(const [name,map] of [['butterbur','palmate'],['hartsTongue','strap']]){
    assert.equal(plantCatalog[name].materialMap,map)
    const m=getPlantMap(map)
    assert.equal(m.wrap,'clamp')
    assert.ok(m.width<=256&&m.height<=256)
    for(let i=0;i<4;i++){
      const levels=new Set()
      for(let j=i;j<m.data.length;j+=4)levels.add(m.data[j])
      assert.ok(levels.size>16)
    }
    const a=getPlantData(name)
    assert.ok(a.attributes.uv.every(t=>t>=0&&t<=1))
  }
})

test('path clearance, moisture, disturbance and dormancy select different layers',()=>{
  const f=createBiome({biome:'primeval',seed:214,edgeAt:x=>x,moistureAt:(x,z)=>z<0?.16:.93,
    disturbanceAt:x=>x>5?1:.14,densityAt:x=>x>4&&x<5?0:1})
  try{
    for(const name of [...names,'grass']){
      for(const x of [-1,0,4.5,6])assert.equal(f.sample(x,1)[name],0,name)
    }
    const wet=f.sample(2,1),dry=f.sample(2,-1)
    assert.equal(wet.bracken,0);assert.ok(dry.bracken>0)
    for(const n of names.filter(n=>n!=='bracken')){
      assert.ok(wet[n]>0,n);assert.equal(dry[n],0,n)
    }
    const fringe=f.sample(.18,1)
    assert.equal(fringe.royalFern,0);assert.ok(fringe.hartsTongue>0)
    f.setConditions({season:'winter'})
    for(const n of ['royalFern','butterbur','giantHorsetail']){
      assert.equal(f.sample(2,1)[n],0)
      assert.equal(getPlantData(n,{season:'winter'}).index.length,0)
    }
    assert.ok(f.sample(2,1).hartsTongue>0)
    f.setConditions({season:'summer'})
    assert.deepEqual(f.sample(2,1),wet)
  }finally{f.dispose()}
})

test('priority gaps survive tile edges, wind and a full regrowth cycle',()=>{
  let reads=0
  const f=createBiome({biome:'primeval',extent:8,distance:16,seed:615,standAt:false,density:1.75,
    edgeAt:(x,z)=>Math.abs(x-.28*Math.sin(z))-.43,moistureAt:x=>x<0?.475:.833,
    heightAt(x,z){reads++;return .012*x-.075*z}})
  const c=overhead()
  const gather=()=>names.map(name=>placed(f.group.getObjectByName('Understory · '+name)))
  try{
    f.update(c,0,.39)
    const groups=gather(),initial=reads
    for(const [i,list] of groups.entries()){
      assert.ok(list.length>0,names[i])
      const clearance=plantCatalog[names[i]].profile.clearance
      for(const [x,y,z] of list){
        assert.ok(Math.abs(y-(.012*x-.075*z))<1e-5)
        assert.ok(Math.abs(x-.28*Math.sin(z))>.43)
        for(let j=0;j<Math.min(4,i);j++){
          const nearPads=names[i]==='giantHorsetail'&&names[j]==='butterbur'
          const gap=(clearance+plantCatalog[names[j]].profile.clearance)*(nearPads?.971:i<4?.55:.32)
          for(const [a,,b] of groups[j])assert.ok(Math.hypot(x-a,z-b)>=gap-1e-6,names[i]+' / '+names[j])
        }
      }
    }
    f.setHeight(3.2);f.setGrowth(0);f.update(c,.8,.83)
    assert.equal(gather().flat().length,0)
    f.setGrowth(1);f.setConditions({drought:.65,wetness:.33})
    f.update(c,1.3,1.19,{x:1,z:0,radius:1,strength:.8})
    assert.deepEqual(gather(),groups)
    assert.equal(reads,initial)
  }finally{f.dispose();f.dispose()}
})

test('a ledge and the soil directly below it are independent planting surfaces',()=>{
  const roots=[{x:1,z:1,y:3.64,scale:1.57,variant:1},{x:1,z:1,variant:2}]
  for(const species of ['ostrichFern','hartsTongue']){
    let reads=0
    const opts={roots,surfaceAt(){reads++;return {height:-.12,normal:[.16,1,.08]}}}
    const field=createWildPlant({...opts,species})
    try{
      const c=overhead(),expected=[[1,Math.fround(-.12),1],[1,Math.fround(3.64),1]]
      // The ground can enter the overlap while the ledge is still close.
      // Each representation must have exactly the same attachment point.
      for(const height of [.74,2.1,1.52]){
        field.setHeight(height)
        const ranges=[]
        for(let y=5;y<=17;y++){
          c.position.y=y;c.updateMatrixWorld();field.update(c,1,.45)
          const local=placed(field.group,false),distant=placed(field.group,true)
          for(const layer of [local,distant]){
            assert.equal(new Set(layer.map(r=>r[1])).size,layer.length)
            for(const r of layer)assert.ok(expected.some(p=>p.every((v,i)=>v===r[i])))
          }
          for(const p of expected)assert.ok([...local,...distant].some(r=>r[1]===p[1]))
          ranges.push([local.length,distant.length])
        }
        assert.deepEqual(ranges[0],[2,0])
        assert.ok(ranges.some(([a,b])=>a+b>2))
        assert.deepEqual(ranges.at(-1),[0,2])
      }
      assert.equal(reads,1)
      for(const lod of ['near','stand']){
        const baked=getStandData(species,{...opts,lod})
        assert.equal(baked.roots,2)
        assert.ok(baked.bounds.min[1]<-.1&&baked.bounds.max[1]>4.21)
      }
      assert.equal(reads,3)
    }finally{field.dispose()}
  }
})
