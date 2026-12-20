import test from 'node:test'
import assert from 'node:assert/strict'
import {OrthographicCamera,PerspectiveCamera} from 'three/webgpu'
import {createCrop,createMixedField,createBiome,createHopYard,arableProfiles,cropProfiles} from 'flora-brasil'
import {createFieldPattern,getPlantTemplate,getPlantData,getBedPlan,getHopPlan,plantCatalog} from 'flora-brasil/geometry'

function overhead(x=0,z=0){
  const c=new OrthographicCamera(-8,8,8,-8,.01,100)
  c.position.set(x,5,z);c.up.set(0,0,-1);c.lookAt(x,0,z)
  return c
}

function visible(group){
  const out=[]
  group.traverseVisible(obj=>{
    const g=obj.geometry,root=g?.attributes.root
    if(!root)return
    for(let i=0;i<g.instanceCount;i++){
      const values=Array.from(root.array.subarray(i*root.data.stride,(i+1)*root.data.stride))
      out.push({group:obj.parent.name,values})
    }
  })
  return out.sort((a,b)=>a.values[0]-b.values[0]||a.values[2]-b.values[2])
}

test('overlapping views and thinner quality keep the same owners and lodged stems',()=>{
  const keys=['lentil','barley','pea']
  const params={mix:{lentil:5,barley:3,pea:1},seed:29,extent:1200,distance:11,
    cultivation:{sowing:'broadcast',lodging:.95,ripening:.88,gaps:.32,tramlines:8},
    densityAt:(x,z)=>z<3.19?1:0,surfaceAt:(x,z)=>({height:x*.12+z*.04,normal:[-.12,1,-.04]})}
  const camera=overhead(),field=createMixedField(params)
  field.update(camera,0)
  const before=visible(field.group),byLocation=new Map(),types=new Set()
  let fallen=0
  for(const {group,values} of before){
    const [x,y,z]=values,k=x+','+z
    assert.ok(!byLocation.has(k))
    assert.ok(z<3.19&&Math.abs(y-.12*x-.04*z)<1e-5)
    assert.equal(values.length,16)
    const s=field.sample(x,z)
    assert.equal(group,'Crop · '+s.species)
    assert.ok(s.cover>0&&s.wheel<1)
    assert.ok(Math.abs(values[15]-s.maturityOffset)<1e-6)
    assert.ok(Math.abs(Math.hypot(...values.slice(12,15))-1)<1e-6)
    if(values[14]<.83)fallen++
    byLocation.set(k,values);types.add(s.species)
  }
  assert.deepEqual([...types].sort(),keys.sort())
  assert.ok(fallen>40)
  const versions=()=>field.group.children.flatMap(g=>g.children.map(m=>m.geometry.attributes.root.data.version))
  const initial=versions()
  field.setConditions({maturity:1,drought:.53});field.setGrowth(.4)
  field.update(camera,9,1.1)
  assert.deepEqual(versions(),initial)
  field.update(overhead(91,-128),10)
  field.update(camera,11)
  assert.deepEqual(visible(field.group),before)
  const low=createMixedField({...params,quality:0})
  low.update(camera,0)
  const sparse=visible(low.group)
  assert.ok(sparse.length<before.length&&sparse.length>before.length*.45)
  for(const {values:v} of sparse){
    const high=byLocation.get(v[0]+','+v[2])
    // The tenth channel is the quality-dependent distance to fade out.
    assert.ok(high&&v[9]<=high[9])
    assert.deepEqual(v.with(9,high[9]),high)
  }
  low.dispose();field.dispose();field.dispose()
})

test('farm controls reserve real lanes, gaps, margins and a stable seed',()=>{
  const p={headland:1.75,extent:10,tramlines:6,gaps:1,ripening:1,lodging:.6,seed:971}
  const first=createFieldPattern(p),second=createFieldPattern(p)
  assert.equal(first.sample(.86,2).density,0)
  assert.equal(first.sample(-6.86,-2).density,0)
  assert.equal(first.sample(12,1).density,0)
  assert.ok(first.sample(0,9).height<.5)
  let early=false,late=false,weak=false
  for(let i=0;i<64;i++){
    const x=Math.sin(i)*6,z=Math.cos(i*.91)*6,s=first.sample(x,z)
    assert.deepEqual(s,second.sample(x,z))
    early||=s.maturityOffset<-.068
    late||=s.maturityOffset>.068
    weak||=s.density<.45&&s.height<.87
  }
  assert.ok(early&&late&&weak)
  const field=createCrop({cultivation:p,extent:10})
  assert.equal(field.hasRootNear(.86,1,.072),false)
  field.dispose()
  assert.throws(()=>createFieldPattern({tramlines:.2}))
  assert.throws(()=>createFieldPattern({lodging:2}))
  assert.throws(()=>createMixedField({mix:{pea:-1}}))
  assert.throws(()=>createMixedField({mix:{}}))
  assert.throws(()=>createMixedField({mix:{constructor:1}}))
  assert.throws(()=>createCrop({cultivation:'unknown'}))
})

test('hop cords and pins land on real footings, anchored to their wire on a grade',()=>{
  const heightAt=(x,z)=>.16*Math.sin(.28*z)+.039*x
  const p={seed:91,density:1.21,rowSpacing:2.41,extent:8.1,heightAt}
  const {posts,cords,wires}=getHopPlan(p)
  assert.ok(posts.length&&wires.length&&cords.length)
  for(const post of posts){
    assert.ok(post.foot[1]<heightAt(post.foot[0],post.foot[2]))
    assert.ok(post.top[1]>post.pin[1])
  }
  for(const {foot,tie} of cords){
    const wire=wires.find(({start,end})=>start[0]===tie[0]&&start[2]<tie[2]&&end[2]>tie[2])
    const {start:a,end:b}=wire,t=(tie[2]-a[2])/(b[2]-a[2])
    assert.ok(Math.abs(a[1]+(b[1]-a[1])*t-tie[1])<1e-10)
    assert.equal(foot[1],heightAt(foot[0],foot[2])-.025)
  }
  const yard=createHopYard(p),c=overhead()
  yard.update(c,0)
  assert.equal(yard.group.children.filter(child=>child.isInstancedMesh).length,1)
  const plan=yard.plan
  for(const {values:[x,y,z]} of visible(yard.group)){
    assert.ok(cords.some(({foot:f})=>Math.hypot(x-f[0],z-f[2])<1e-5))
    assert.ok(Math.abs(y-heightAt(x,z))<1e-6)
  }
  yard.update(c,3)
  assert.equal(plan,yard.plan)
  yard.setHeight(3.21)
  assert.equal(yard.plan.height,3.21)
  yard.dispose();yard.dispose()
  assert.equal(yard.group.children.length,0)
})

test('all field recipes fit the game camera without a pass per plant',()=>{
  const c=new PerspectiveCamera(54,1.55,.025,110)
  for(const [biome,profile] of Object.entries(arableProfiles)){
    const field=createBiome({biome,quality:0,extent:512,distance:22})
    const h=profile.height
    c.position.set(1,h+.58,5.1);c.lookAt(0,h*.53,1.3)
    field.update(c,2,.56)
    let calls=0,tris=0
    field.group.traverseVisible(obj=>{
      if(!obj.geometry)return
      calls++
      const g=obj.geometry
      tris+=g.instanceCount*Math.min(g.drawRange.count,g.index.count)/3
    })
    assert.ok(calls>0&&calls<74,biome+' draws '+calls)
    assert.ok(tris>5000&&tris<880000,biome+' triangles '+tris)
    field.dispose()
  }
})

test('cut-and-come-again greens keep living basal shoots at every distance',()=>{
  for(const [key,{profile}] of Object.entries(plantCatalog)){
    if(profile.harvest!=='cut')continue
    for(const lod of ['stand','far','mid','near']){
      const full=getPlantData(key,{lod}),cut=getPlantData(key,{lod,fruit:0})
      assert.ok(cut.index.length>0&&cut.index.length<full.index.length,key)
      assert.ok(cut.attributes.organ.every(id=>id===9))
      assert.ok(cut.bounds.max[1]<full.bounds.max[1]*.6,key)
    }
    assert.ok(getPlantTemplate(key,{lod:'stand'}).count<=3*360,key)
  }
  for(const biome of ['saxonGarden','leafBed','perennialBed','potHerbs','saladBed','turnipBed','bulbBed','heritageRoots','brassicas']){
    const plan=getBedPlan({biome}),field=createBiome({biome})
    assert.deepEqual(plan,field.plan)
    for(const [name,roots] of Object.entries(plan.roots)){
      assert.ok(roots.length&&plantCatalog[name].profile.harvest)
      field.setFruitAt(name,0,0)
    }
    field.update(overhead(),2)
    field.dispose()
  }
  assert.equal(Object.keys(cropProfiles).length,41)
})

test('hop bines respect a convex grade and the same ties after moving and resizing',()=>{
  const heightAt=(x,z)=>.62*Math.cos((z+2.6)*Math.PI/2.6)+x*.065
  const p={seed:713,extent:1200,distance:11,heightAt,cultivation:'broadcast'}
  const yard=createHopYard(p)
  assert.equal(yard.pattern.lodging,0)
  let capped=0
  for(const [a,b,height] of [[0,0,4.7],[95,81,3.8],[-62,-72,2.1],[-62,-72,5.25],[0,0,4.7]]){
    yard.setHeight(height)
    yard.update(overhead(a,b),0)
    const cords=yard.plan.cords
    const roots=visible(yard.group)
    assert.ok(roots.length)
    for(const {values:[x,y,z,scale]} of roots){
      const cord=cords.find(({foot:f})=>Math.hypot(x-f[0],z-f[2])<1e-5)
      assert.ok(cord,'missing cord at '+x+' / '+z)
      assert.ok(y+height*scale<=cord.tie[1]+1e-5)
      if(y+height>cord.tie[1]+.01)capped++
    }
  }
  assert.ok(capped>20)
  const prior=yard.plan
  assert.throws(()=>yard.setHeight(.1))
  assert.equal(yard.plan,prior)
  yard.dispose()
})

test('zero companion density removes whole batches and gives their ground back to the main crop',()=>{
  for(const [biome,expected] of [['medieval',['Crop · spelt']],['aftermath',['Crop · stubble']]]){
    const field=createMixedField({biome,flowers:0})
    assert.deepEqual(field.group.children.map(o=>o.name),expected)
    field.dispose()
  }
  const valley=createMixedField({biome:'palatinate',flowers:0})
  assert.equal(valley.sample(2,0).species,'wheat')
  assert.ok(!valley.group.children.some(o=>o.name==='Wildflowers'))
  valley.dispose()
  assert.throws(()=>createCrop({cultivation:'__proto__'}))
})

test('exported cereal ears take the weight of ripe grain and rain without moving the base',()=>{
  for(const [name,profile] of Object.entries(cropProfiles)){
    if(!profile.cereal)continue
    for(const lod of ['near','far']){
      const get=(maturity,wetness)=>getPlantData(name,{seed:713,variant:1,lod,maturity,wetness}).attributes
      const early=get(.28,0),ripe=get(1,0),rain=get(1,1)
      assert.deepEqual(early.organ,ripe.organ)
      let loaded=0,base=0
      for(let j=0;j<ripe.organ.length;j++){
        const i=j*3,y=early.position[i+1]
        if(y<profile.height*.47){
          assert.equal(early.position[i],rain.position[i])
          base++
        }
        if(y<profile.height*.81||ripe.organ[j]!==2)continue
        assert.ok(rain.position[i]>ripe.position[i]&&ripe.position[i]>early.position[i])
        loaded++
      }
      assert.ok(base&&loaded,name+' '+lod)
    }
  }
})

test('richer grain heads stay below previous crop costs at walking height',()=>{
  const camera=new PerspectiveCamera(55,1.82,.025,110)
  camera.position.set(1,1.65,5.1)
  // Previous release, one visible pass at seed 713, in Eco and High.
  const baseline={wheat:[626180,1125482],barley:[696032,1253924],rye:[594206,1067072],
    oats:[484116,877184],buckwheat:[316230,601660]}
  for(const [species,budgets] of Object.entries(baseline))for(const [quality,budget] of budgets.entries()){
    const field=createCrop({species,seed:713,extent:40,distance:22,quality})
    camera.lookAt(0,cropProfiles[species].height*.53,1.3)
    field.update(camera,0,.4)
    let triangles=0
    field.group.traverseVisible(({geometry:g})=>{
      if(g)triangles+=g.instanceCount*Math.min(g.drawRange.count,g.index.count)/3
    })
    field.dispose()
    assert.ok(triangles>0&&triangles<=budget,species+' '+quality+' '+triangles)
  }
})

test('stand greens retain the outer leaves and crown height on a small budget',()=>{
  function size(mesh,start=mesh.start,count=mesh.count){
    const p=mesh.attributes.position
    let h=0,l=0,r=0,a=0,b=0
    for(let i=start;i<start+count;i++){
      const k=mesh.index.getX(i)
      h=Math.max(h,p.getY(k))
      l=Math.min(l,p.getX(k));r=Math.max(r,p.getX(k))
      a=Math.min(a,p.getZ(k));b=Math.max(b,p.getZ(k))
    }
    return {h,width:Math.hypot(r-l,b-a)}
  }
  for(const [key,{profile}] of Object.entries(plantCatalog)){
    if(!profile.greens)continue
    for(let variant=0;variant<3;variant++){
      const params={variant,seed:713}
      const high=getPlantTemplate(key,params),low=getPlantTemplate(key,{...params,lod:'stand'})
      const full=size(high)
      assert.ok(low.count<=3*350&&high.count<=3*4800,key)
      for(const reduced of [size(high,0,high.ranges[0]),size(low)]){
        assert.ok(Math.abs(reduced.h/full.h-1)<.1,key)
        assert.ok(Math.abs(reduced.width/full.width-1)<.17,key)
      }
    }
  }
})
