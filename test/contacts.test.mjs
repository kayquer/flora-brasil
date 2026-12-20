import test from 'node:test'
import assert from 'node:assert/strict'
import {contactSlots} from '../src/contacts.js'
import {contactUniforms} from '../src/contact-node.js'
import {Matrix4,OrthographicCamera,Vector3} from 'three'
import {createPlantContacts,createObstacleMask,createCrop,createGrass,createBiome,random} from 'flora-brasil'
import {createObstacleMask as cpuMask} from 'flora-brasil/geometry'

const body=(id,x=0,z=0)=>({id,x,y:0,z})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)

test('contact identity survives reordering, invalid frames, removal and reuse',()=>{
  const c=createPlantContacts({capacity:4})
  c.advance(0,[body('b',4),body(3,2),body('a'),body(1,-2)])
  const sample=()=>Array.from({length:c.count},(_,i)=>c.sample(i))
  assert.deepEqual(sample().map(a=>a.id),[1,3,'a','b'])
  const before=sample()
  assert.throws(()=>c.advance(.03,[body(1),body(2),body(3),body(1)]),/Duplicate/)
  assert.throws(()=>c.advance(.03,[body(1),body(2),body(3),body(4),body(5)]),/capacity/)
  assert.throws(()=>c.advance(.03,[body('a'),body('b',NaN)]))
  assert.deepEqual(sample(),before)
  c.advance(.03,[body('a',.15),body(1,-2.14),body('b',4.1),body(3,2.1)])
  sample().forEach((a,i)=>close(a.fromX,before[i].x))
  c.advance(.03,[body('b',4.2),body('a',.3)])
  assert.equal(c.count,2)
  assert.ok(c.sample(0).fromX<.15)
  c.advance(.03,[body(3,2.35),body('b',4.3)])
  close(c.sample(0).fromX,2.35)
  const out={}
  assert.equal(c.sample(1,out),out)
  assert.equal(out.id,'b')
  c.clear()
  assert.equal(c.count,0)
  assert.throws(()=>c.sample(0))
})

test('the sweep follows a turn, freezes while paused and resets on jumps in time or position',()=>{
  const c=createPlantContacts()
  const step=(x,z,dt=1/60,teleport=false)=>c.advance(dt,[{x,y:0,z,teleport}]).sample(0)
  step(0,0)
  const b=step(-.12,0)
  assert.deepEqual(step(-.12,0,0),b)
  const turn=step(-.12,.105)
  close(turn.fromX,-.12);close(turn.fromZ,0)
  close(step(52,-12).fromX,52)
  close(step(51.5,-12,.016,true).fromX,51.5)
  close(step(52,-12,.4).fromX,52)
  close(step(53,-12,0).fromX,53)
  for(const fps of [30,60,120]){
    for(let i=0;i<=fps*2;i++)step(3.1*i/fps,0,1/fps)
    close(c.sample(0).x-c.sample(0).fromX,.13*3.1)
    for(let i=0;i<fps;i++)step(6.2,0,1/fps)
    close(c.sample(0).fromX,6.2)
  }
  const instant=createPlantContacts({maxTrail:0})
  instant.advance(0,[body(1)]).advance(.016,[body(1,.2)])
  close(instant.sample(0).fromX,.2)
})

test('a rounded jump keeps a continuous trail and a sprint respects its length budget',()=>{
  const contacts=createPlantContacts()
  let previous
  for(let i=-30;i<30;i++){
    const x=1.248*Math.sin(i/60*1.62/1.248)
    const y=1.04*Math.max(0,1-1.42*x*x)
    const a=contacts.advance(1/60,[{x,y,z:0}]).sample(0)
    if(previous)assert.ok(Math.hypot(a.fromX-previous.fromX,a.fromY-previous.fromY)<.09)
    previous=a
  }
  const short=createPlantContacts({maxTrail:.25})
  for(let i=0;i<30;i++)short.advance(.016,[body(1,i*.16)])
  const sprint=short.sample(0)
  close(sprint.x-sprint.fromX,.25)
  const longStep=short.advance(.08,[body(1,sprint.x+.54)]).sample(0)
  close(longStep.fromX,sprint.x)
})

test('a rounded foot is tangent to the supplied terrain normal in world metres',()=>{
  const c=createPlantContacts()
  for(const nx of [-1.6,-.82,0,.49,1.3]){
    const up=new Vector3(nx,1,.43).normalize(),radius=.31
    for(const normal of [up,up.clone().multiplyScalar(5).toArray()]){
      const a=c.advance(.03,[{x:3,y:7,z:-3,radius,height:2*radius,normal}]).sample(0)
      close((a.y+radius-7)*up.y,radius)
      close(a.height,.62)
    }
  }
  assert.throws(()=>createPlantContacts({capacity:5}))
  assert.throws(()=>createPlantContacts({recovery:-1}))
  assert.throws(()=>c.advance(-1,[]))
  for(const invalid of [{y:NaN},{radius:-.1},{radius:.5,height:.4},{normal:[0,-1,0]},{normal:[0,0,0]}]){
    assert.throws(()=>c.advance(0,[{...body(1),...invalid}]))
  }
  assert.throws(()=>createPlantContacts({capacity:2}).advance(.03,[body(undefined)]))
  assert.throws(()=>createGrass({contacts:{}}),/createPlantContacts/)
})

test('contact up follows the body on a sphere and can be sampled without aliasing',()=>{
  const c=createPlantContacts(),r=.28
  const down={x:0,y:-900,z:0,radius:r,height:1.7,up:[0,-1,0],normal:[0,-1,0]}
  const out=c.advance(1/60,[down]).sample(0)
  assert.deepEqual(out.up,[0,-1,0])
  close(out.y,-900)
  close(out.y+r*out.up[1],-900.28)
  const slot=contactSlots(c)[0]
  close(slot.base.y,-900.28)
  const axis=out.up
  axis[1]=27
  down.up[1]=11
  assert.equal(c.sample(0,out).up,axis)
  assert.deepEqual(out.up,[0,-1,0])
  c.advance(0,[{x:2,y:3,z:-4,radius:r}])
  assert.deepEqual(c.sample(0,out).up,[0,1,0])
  close(slot.base.y,3+r)
  const up=new Vector3()
  c.advance(0,[{x:3,y:7,z:-4,radius:r,up:[5,0,0]}])
  assert.equal(c.sample(0,{up}).up,up)
  assert.deepEqual(up.toArray(),[1,0,0])
  close(slot.base.x,3+r)
})

test('a rotated slope supports a tangent foot and invalid axes leave the frame untouched',()=>{
  const c=createPlantContacts(),up=new Vector3(3,-2,7).normalize()
  const n=up.clone().add(new Vector3(.3,.4,-.23)).normalize()
  const foot=new Vector3(2,-300,125),radius=.26
  const actor={...foot,up:up.clone().multiplyScalar(5),normal:n.clone().multiplyScalar(4),radius}
  const before=c.advance(.03,[actor]).sample(0)
  const center=new Vector3().copy(before).addScaledVector(new Vector3().fromArray(before.up),radius)
  close(center.clone().sub(foot).dot(n),radius)
  close(center.distanceTo(foot),radius/n.dot(up))
  for(const bad of [{up:[]},{up:[0,0,0]},{up:[Infinity,1,0]},{up:{x:1,y:NaN,z:0}},
    {normal:[0,0,0]},{up:[1,0,0],normal:[0,1,0]},{normal:up.clone().negate()}]){
    assert.throws(()=>c.advance(.03,[{...actor,...bad}]))
    assert.deepEqual(c.sample(0),before)
  }
})

test('independent axes and projected contact bounds follow moving IDs through a rotated field',()=>{
  const c=createPlantContacts({capacity:2})
  const a={...body('east',2),up:[1,0,0],normal:[1,.3,0]}
  const b={...body('south',-4),y:-9,up:[0,-1,0]}
  c.advance(0,[a,b])
  const prior=[c.sample(0),c.sample(1)]
  const transform=new Matrix4().makeRotationZ(.81).scale(new Vector3(2,.84,.59))
  const u=contactUniforms(c,transform.clone().invert())
  c.advance(.02,[{...b,x:-3.82,y:-9.03},{...a,x:2.08,z:.14}])
  u.update(transform)
  for(const [i,old] of prior.entries()){
    const s=c.sample(i)
    assert.equal(s.id,old.id)
    assert.deepEqual(s.up,old.up)
    close(s.fromX,old.x);close(s.fromY,old.y);close(s.fromZ,old.z)
    const axis=new Vector3().fromArray(s.up)
    const along=k=>axis.dot(new Vector3().setFromMatrixColumn(transform,k))
    const {up,projection}=u.actors[i]
    close(up.value.distanceTo(axis),0)
    close(projection.value.x,along(1))
    close(projection.value.y,Math.hypot(along(0),along(2)))
    close(projection.value.z,new Vector3().copy(s).sub(old).dot(axis))
  }
  c.advance(.02,[{...a,up:[0,0,1],normal:[0,0,1],teleport:true}])
  u.update(transform)
  close(u.actors[0].projection.value.z,0)
  assert.equal(u.actors[1].base.value.w,0)
})

test('obstacle bins match a full search on both sides of cell edges and for oversized discs',()=>{
  assert.equal(createObstacleMask,cpuMask)
  const rng=random(886),clearance=.073,reach=.467
  const items=Array.from({length:190},()=>({x:(rng()-.5)*68,z:(rng()-.5)*61,radius:.1+rng()*.91}))
  items.push({x:-1,z:0,radius:.204},{x:0,z:0,radius:12.4})
  const mask=createObstacleMask(items,{clearance,reach})
  for(let i=0;i<3200;i++){
    const x=i<40?i-20:(rng()-.5)*66,z=i<40?0:(rng()-.5)*66
    let gap=Infinity
    for(const c of items)gap=Math.min(gap,Math.hypot(x-c.x,z-c.z)-c.radius)
    assert.equal(mask.densityAt(x,z),Number(gap>=clearance))
    close(mask.heightScaleAt(x,z),gap<clearance?0:Math.min(1,gap/reach))
  }
  const solid=createObstacleMask([{x:0,z:0,radius:.2}],{reach:0})
  assert.equal(solid.heightScaleAt(.2,0),1)
  assert.equal(solid.densityAt(.19,0),0)
  assert.throws(()=>createObstacleMask(items,{cellSize:0}))
  assert.throws(()=>createObstacleMask([{x:0,z:0,radius:-1}]))
})

function camera(){
  const c=new OrthographicCamera(-4,4,4,-4,.01,100)
  c.position.set(0,.78,1)
  c.lookAt(0,.7,0)
  c.updateMatrixWorld()
  return c
}

test('sharing actors does not modify their trails, instance buffers, or field topology',()=>{
  const contacts=createPlantContacts({capacity:2}),c=camera()
  contacts.advance(0,[body(1),body(2)]).advance(.03,[body(2,.3),body(1,-.3)])
  const sample=contacts.sample(1)
  for(const create of [createGrass,createCrop,createBiome]){
    const field=create({contacts,extent:2,distance:5})
    field.update(c,0,.5)
    const buffers=new Map()
    field.group.traverse(m=>{
      const g=m.geometry
      if(!g?.attributes.root)return
      assert.equal(g.attributes.leafPair,undefined)
      const data=g.attributes.root.data
      buffers.set(m,[data,data.version,g.instanceCount,m.material])
    })
    assert.ok(buffers.size)
    field.update(c,1,.9,{x:1,z:0,strength:.6})
    for(const [m,[data,version,count,material]] of buffers){
      assert.equal(m.geometry.attributes.root.data,data)
      assert.equal(data.version,version)
      assert.equal(m.geometry.instanceCount,count)
      assert.equal(m.material,material)
    }
    assert.deepEqual(contacts.sample(1),sample)
    field.dispose()
  }
})

test('leaf neighbours use occupied sites and only the nearest detail tiers carry the attribute',()=>{
  const c=camera(),roots=[body(0,-.2),body(1,.2),body(2,2)]
  const field=createCrop({species:'tobacco',roots,leafSeparation:true})
  const pairs=()=>{
    const seen=[]
    for(const m of field.group.children)if(m.visible){
      const g=m.geometry,{root,leafPair}=g.attributes
      for(let i=0;i<g.instanceCount;i++)seen.push([root.getX(i),leafPair?.getX(i),leafPair?.getZ(i)])
    }
    return seen.sort((a,b)=>a[0]-b[0])
  }
  field.update(c,0)
  const near=pairs()
  assert.equal(near.length,3)
  close(near[0][1],.2);close(near[1][1],-.2)
  assert.equal(near[0][2],0);assert.equal(near[2][1],0)
  c.position.z=7
  c.updateMatrixWorld()
  field.update(c,.1)
  const far=pairs()
  assert.ok(far.length&&far.every(a=>a[1]===undefined))
  field.dispose()
})

test('sown leaf pairs survive a tile edge, an unload and return without extra habitat samples',()=>{
  let visits=0
  const options={species:'tobacco',extent:18,distance:7,seed:1342,jitter:0,
    densityAt:(x,z)=>{visits++;return z>0&&x>0?0:1}}
  const c=camera(),field=createCrop({...options,leafSeparation:true})
  const control=createCrop(options)
  function inspect(plot,x){
    c.position.set(x,1,0)
    c.up.set(0,0,-1)
    c.lookAt(x,0,0)
    c.updateMatrixWorld()
    visits=0
    plot.update(c,0)
    const result=[]
    for(const mesh of plot.group.children)if(mesh.visible){
      const g=mesh.geometry,{leafPair:p,root}=g.attributes
      if(!p)continue
      for(let i=0;i<g.instanceCount;i++){
        const a=root.getX(i),b=root.getZ(i)
        if(a*a+b*b>1.3**2)continue
        const pair=[p.getX(i),p.getY(i),p.getZ(i),p.getW(i)]
        for(const [dx,dz] of [pair.slice(0,2),pair.slice(2)]){
          assert.ok(Math.hypot(dx,dz)>0)
          assert.ok(a+2*dx<0||b+2*dz<0,'masked neighbour')
        }
        result.push([a,b,...pair])
      }
    }
    return {result:result.sort((a,b)=>a[0]-b[0]||a[1]-b[1]),visits}
  }
  let first
  for(const x of [-.001,.001,14,-.001]){
    const a=inspect(field,x),b=inspect(control,x)
    assert.equal(a.visits,b.visits)
    if(x>1)continue
    assert.ok(a.result.length>3)
    first??=a.result
    assert.deepEqual(a.result,first)
  }
  field.dispose();control.dispose()
})
