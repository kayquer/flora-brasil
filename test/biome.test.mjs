import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,OrthographicCamera} from 'three/webgpu'
import {createBiome,createTallGrass,createUnderstory,understoryProfiles,createTrackProfile} from '../src/field.js'

function overhead(span=5){
  const camera=new OrthographicCamera(-span,span,span,-span,.01,100)
  camera.position.set(0,15,0)
  camera.up.set(0,0,-1)
  camera.lookAt(0,0,0)
  return camera
}

function roots(group){
  const points=[]
  for(const mesh of group.children){
    if(!mesh.visible)continue
    const root=mesh.geometry.attributes.root
    if(!root)continue
    for(let i=0;i<mesh.geometry.instanceCount;i++)
      points.push(`${root.getX(i).toFixed(4)},${root.getZ(i).toFixed(4)}`)
  }
  return points.sort()
}

function biomeRoots(biome){
  return Object.fromEntries(biome.group.children.map(layer=>[layer.name,roots(layer)]))
}

const rootCount=map=>Object.values(map).reduce((sum,points)=>sum+points.length,0)

test('tall grass stands contain separate rooted reed, cattail and hay forms',()=>{
  const camera=overhead(4)
  for(const [species,expected] of [
    ['reeds',['Reed','Cattail']],
    ['hay',['Foxtail','Plume','Oat']]
  ]){
    const stand=createTallGrass({species,seed:39,extent:2,distance:8})
    try{
      stand.update(camera,0)
      const seen=new Set(),names=new Set()
      for(const mesh of stand.group.children){
        if(!mesh.visible)continue
        names.add(mesh.name)
        const botanical=species==='hay'?'Poaceae':mesh.name==='Cattail'?'Typha':'Phragmites australis'
        assert.equal(mesh.userData.scientificName,botanical)
        assert.equal(mesh.geometry.userData.scientificName,botanical)
        assert.ok(mesh.geometry.index.count>0)
        const root=mesh.geometry.attributes.root
        assert.equal(root.data.stride,12)
        for(let i=0;i<mesh.geometry.instanceCount;i++){
          const id=`${root.getX(i).toFixed(4)},${root.getZ(i).toFixed(4)}`
          assert.ok(!seen.has(id),`duplicate plant root ${id}`)
          seen.add(id)
        }
      }
      for(const name of expected)assert.ok(names.has(name),`${species} should include ${name}`)
      assert.ok(seen.size>0)
    }finally{stand.dispose()}
  }
})

test('moisture changes wet and dry species weights',()=>{
  const dry=createBiome({moistureAt:()=>.03,disturbanceAt:()=>.91,flowers:0})
  const wet=createBiome({moistureAt:()=>1,disturbanceAt:()=>.91,flowers:0})
  try{
    const d=dry.sample(1.13,-.37),w=wet.sample(1.13,-.37)
    assert.equal(d.moisture,.03)
    assert.equal(w.moisture,1)
    assert.ok(w.reeds>d.reeds)
    assert.ok(d.hay>w.hay)
  }finally{dry.dispose();wet.dispose()}
})

test('custom cover and height masks stay spatial and seeded roots repeat',()=>{
  const options={seed:821,flowers:0,extent:3,distance:8,
    densityAt:x=>x>=0?1:0,heightScaleAt:(_x,z)=>z>=0?1:0}
  const camera=overhead(4)
  const a=createBiome(options),b=createBiome(options),other=createBiome({...options,seed:822})
  try{
    assert.equal(a.sample(-1,1).grass,0)
    assert.ok(a.sample(1,1).grass>0)
    for(const field of [a,b,other])field.update(camera,0)
    const first=biomeRoots(a)
    assert.deepEqual(biomeRoots(b),first)
    assert.notDeepEqual(biomeRoots(other),first)
    assert.ok(rootCount(first)>0)
    for(const points of Object.values(first))for(const point of points){
      const [x,z]=point.split(',').map(Number)
      assert.ok(x>=0&&z>=0,`root escaped custom masks: ${point}`)
    }
  }finally{a.dispose();b.dispose();other.dispose()}
})

test('sparse reed quality retains a stable subset of roots',()=>{
  const camera=overhead(5)
  const full=createTallGrass({species:'reeds',seed:214,extent:3.5,distance:8,quality:1})
  const sparse=createTallGrass({species:'reeds',seed:214,extent:3.5,distance:8,quality:0})
  try{
    full.update(camera,0)
    sparse.update(camera,0)
    const all=new Set(roots(full.group)),kept=roots(sparse.group)
    assert.ok(kept.length>0&&kept.length<all.size)
    for(const point of kept)assert.ok(all.has(point),`sparse view changed root ${point}`)
  }finally{full.dispose();sparse.dispose()}
})

test('zero growth hides the biome and regrowth restores its roots; disposal is safe twice',()=>{
  const camera=overhead(4),biome=createBiome({seed:617,extent:3,distance:8,flowers:0})
  const host=new Group()
  host.add(biome.group)
  try{
    biome.update(camera,0)
    const before=biomeRoots(biome)
    assert.ok(rootCount(before)>0)
    biome.setGrowth(0)
    biome.update(camera,1)
    assert.equal(rootCount(biomeRoots(biome)),0)
    biome.setGrowth(1)
    biome.update(camera,2)
    assert.deepEqual(biomeRoots(biome),before)
    let disposed=0
    const geometries=biome.group.children.flatMap(layer=>layer.children.map(mesh=>mesh.geometry))
    for(const geometry of geometries)geometry.addEventListener('dispose',()=>disposed++)
    biome.dispose()
    biome.dispose()
    biome.update(camera,3)
    assert.equal(disposed,geometries.length)
    assert.equal(biome.group.parent,null)
    assert.equal(biome.group.children.length,0)
  }finally{biome.dispose()}
})

test('a signed border contains each understory and leaves a host opening',()=>{
  const edgeAt=(x,z)=>x+1.4+.22*Math.sin(z)
  const camera=overhead(6)
  for(const [biome,plants] of [['thicket',['bramble','nettle']],['garden',['hollyhock','sage']]]){
    const bed=createBiome({biome,extent:6,edgeAt,width:2.8,densityAt:(_,z)=>Math.abs(z)<.6?0:1})
    bed.update(camera,0)
    const groups=biomeRoots(bed)
    for(const species of plants){
      const ids=groups['Understory · '+species]
      assert.ok(ids.length>=6,species)
      for(const id of ids){
        const [x,z]=id.split(',').map(Number)
        assert.ok(Math.abs(z)>=.6&&edgeAt(x,z)>0&&edgeAt(x,z)<2.8)
      }
    }
    assert.equal(bed.sample(0,0).grass,0)
    for(const species of plants)assert.equal(bed.sample(0,0)[species],0)
    bed.dispose()
  }
  assert.throws(()=>createBiome({biome:'garden',width:0}),RangeError)
  assert.throws(()=>createUnderstory({species:'missing'}),RangeError)
})

test('broad leaf stands preserve seeds across quality, growth and camera travel',()=>{
  const c=overhead(6)
  for(const species of Object.keys(understoryProfiles)){
    const plots=[1,0].map(quality=>createUnderstory({species,quality,extent:512,distance:11}))
    const [full,sparse]=plots
    for(const plot of plots)plot.update(c,0)
    const before=roots(full.group),subset=roots(sparse.group)
    const all=new Set(before)
    assert.ok(subset.length&&subset.length<all.size&&subset.every(k=>all.has(k)))
    const buffers=full.group.children.map(m=>m.geometry.attributes.root.data)
    const versions=buffers.map(b=>b.version)
    full.setConditions({maturity:1,drought:.53,wetness:.82})
    full.setGrowth(.4)
    full.update(c,2,1.1)
    assert.deepEqual(buffers.map(b=>b.version),versions)
    c.position.x=208
    full.update(c,3)
    c.position.x=0
    full.update(c,4)
    assert.deepEqual(roots(full.group),before)
    plots.forEach(plot=>plot.dispose())
  }
})

test('a worn lane and its vegetation use the same local track centers',()=>{
  for(const rowSpacing of [0,2.25,3.2]){
    const settings={seed:713,rowSpacing,moisture:.4,disturbance:.9}
    const field=createBiome({...settings,biome:'tracks',extent:6})
    const wheel=createTrackProfile({...settings,wear:settings.disturbance})
    for(let i=0;i<60;i++){
      const x=Math.sin(i)*3,z=i*.25-6
      const mask=wheel.sample(x,z),site=field.sample(x,z)
      assert.ok(Math.abs(site.lateral-mask.lateral)<1e-8)
      assert.equal(site.grass,mask.grass)
    }
    field.dispose()
  }
})

test('mixed borders keep small crowns out of taller planting sites at tile seams too',()=>{
  const c=overhead(5)
  for(const [biome,a,b,space] of [['garden','hollyhock','sage',.185],['thicket','bramble','nettle',.16]]){
    const plot=createBiome({biome,extent:4.7,seed:617,density:1.55})
    plot.update(c,0)
    const points=biomeRoots(plot)
    const coords=name=>points['Understory · '+name].map(v=>v.split(',').map(Number))
    const tall=coords(a),low=coords(b)
    assert.ok(tall.length>10&&low.length>10)
    const bins=new Map()
    for(const [x,z] of tall){
      const index=Math.floor(x/space)
      if(!bins.has(index))bins.set(index,[])
      bins.get(index).push([x,z])
    }
    for(const [x,z] of low){
      for(let j=Math.floor(x/space)-1;j<=Math.floor(x/space)+1;j++){
        for(const [u,v] of bins.get(j)??[])assert.ok((u-x)**2+(v-z)**2>=(space-.0002)**2)
      }
    }
    plot.dispose()
  }
})
