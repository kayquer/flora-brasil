import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,PerspectiveCamera,LinearMipmapLinearFilter} from 'three/webgpu'
import {createCrop,cropProfiles} from '../src/crops.js'
import {plantShape} from '../src/plants.js'

const read=(a,i)=>new Vector3().fromBufferAttribute(a,i)

test('sunflower heads turn about a common neck and keep a complete silhouette at every distance',()=>{
  for(let variant=0;variant<3;variant++){
    const {attributes:a,index,ranges}=plantShape('sunflower',variant)
    assert.deepEqual(a.position.array,plantShape('sunflower',variant).attributes.position.array)
    assert.equal(ranges.length,3)
    const head=new Set(),rays=[0,0,0]
    let top=0,centers=0
    for(let i=0;i<a.position.count;i++){
      const kind=a.organ.getX(i),p=read(a.position,i),delta=read(a.curl,i)
      top=Math.max(top,p.y)
      if(kind<2){
        assert.equal(delta.lengthSq(),0)
        continue
      }
      const pivot=read(a.hinge,i)
      head.add(pivot.toArray().join(','))
      const fresh=p.sub(pivot),dry=fresh.clone().add(delta)
      assert.ok(Math.abs(fresh.length()-dry.length())<1e-6)
      const n=read(a.normal,i),ripe=n.clone().add(read(a.curlNormal,i))
      assert.ok(Math.abs(ripe.length()-1)<1e-6)
      if(kind===3&&a.organ.getY(i)===1)rays[a.hinge.getW(i)]++
      if(kind===2&&a.organ.getY(i)===.5&&a.organ.getZ(i)===0){
        centers++
        assert.ok(n.z>.90&&ripe.y<-.70)
      }
    }
    assert.equal(centers,1)
    assert.equal(head.size,1)
    assert.ok(Math.abs(top-cropProfiles.sunflower.height)<.06)
    for(const [tier,budget] of [390,880,1300].entries()){
      assert.ok(ranges[tier]<=3*budget)
      assert.ok(rays[tier]>=15)
    }
    for(let k=0;k<index.count;k+=3){
      const ids=[index.getX(k),index.getX(k+1),index.getX(k+2)]
      const [x,y,z]=ids.map(i=>read(a.position,i))
      const normal=new Vector3()
      for(const i of ids)normal.add(read(a.normal,i))
      assert.ok(y.sub(x).cross(z.sub(x)).dot(normal)>1e-8,'Degenerate or reversed face')
    }
  }
})

test('every sunflower leaf starts on its petiole and shares the same emergence and detail tier',()=>{
  for(let variant=0;variant<3;variant++){
    const {attributes:a}=plantShape('sunflower',variant),tips=new Map(),bases=[]
    const key=i=>[a.hinge.getY(i),a.hinge.getW(i),a.organ.getW(i)].join(',')
    for(let i=0;i<a.organ.count;i++){
      if(a.organ.getX(i)===1&&a.organ.getY(i)===0&&a.organ.getZ(i)===0)bases.push(i)
      if(a.organ.getX(i)!==0||a.organ.getY(i)!==1)continue
      const vertices=tips.get(key(i))??[]
      vertices.push(read(a.position,i))
      tips.set(key(i),vertices)
    }
    assert.ok(bases.length>=12)
    for(const i of bases){
      const ring=tips.get(key(i))
      const center=ring.reduce((sum,p)=>sum.add(p),new Vector3()).divideScalar(ring.length)
      assert.ok(center.distanceTo(read(a.position,i))<1e-6)
    }
  }
})

test('a hillside sunflower keeps its root, heading and shape through both sets of detail thresholds',()=>{
  const c=new PerspectiveCamera(54,1.5,.01,40)
  let identity
  for(const quality of [1,0]){
    const plot=createCrop({species:'sunflower',quality,extent:1,seed:713,jitter:0,
      densityAt:(x,z)=>Math.abs(x-.35)<.01&&Math.abs(z-.16)<.01?1:0,
      heightAt:(x,z)=>.35*x-.12*z})
    for(const [distance,tier] of [[.85,2],[3.1,quality?2:1],[5,1],[7.5,quality?1:0],[10,0],[.85,2]]){
      c.position.set(.35,1.6,.16+distance)
      c.lookAt(.35,1.65,.16)
      plot.update(c,0)
      const {geometry:g}=plot.group.children.find(m=>m.visible)
      const {root,habit}=g.attributes
      assert.equal(g.instanceCount,1)
      assert.ok(Math.abs(root.getY(0)-(.35*.35-.12*.16))<1e-6)
      assert.ok(habit.getX(0)>.6,'The flower should face along local +Z')
      const stem=[...root.array.subarray(0,8)]
      identity??=stem
      assert.deepEqual(stem,identity)
      const variant=Math.floor(habit.getW(0)*65536)%3
      assert.equal(g.drawRange.count,plantShape('sunflower',variant).ranges[tier])
    }
    plot.dispose()
  }
})

test('sunflower plots share a single filtered procedural map until the last owner is disposed',()=>{
  const c=new PerspectiveCamera(54,1.5,.01,40)
  c.position.set(0,2.1,2.3)
  c.lookAt(0,1.5,0)
  function make(quality){
    const plot=createCrop({species:'sunflower',extent:1,quality})
    plot.update(c,0)
    const textures=new Set()
    plot.group.children[0].material.colorNode.traverse(n=>{
      if(n.isTextureNode)textures.add(n.value)
    })
    assert.equal(textures.size,1)
    return {plot,map:[...textures][0]}
  }
  const {plot:a,map}=make(1),{plot:b,map:shared}=make(0)
  assert.equal(map,shared)
  assert.equal(map.generateMipmaps,true)
  assert.equal(map.minFilter,LinearMipmapLinearFilter)
  assert.ok(map.image.data.byteLength<=256*256*4)
  let releases=0
  map.addEventListener('dispose',()=>releases++)
  a.dispose()
  a.dispose()
  assert.equal(releases,0)
  b.dispose()
  assert.equal(releases,1)
  const {plot:third,map:rebuilt}=make(1)
  assert.notEqual(map,rebuilt)
  assert.deepEqual(rebuilt.image.data,map.image.data)
  third.dispose()
})
