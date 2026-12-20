import test from 'node:test'
import assert from 'node:assert/strict'
import {Line3,Vector3} from 'three'
import {plantShape} from '../src/plants.js'

const kinds=['bramble','nettle']
const readVec=(a,i)=>[a.getX(i),a.getY(i),a.getZ(i)]
const key=(a,i)=>readVec(a,i).map(v=>v.toFixed(5)).join(',')

function inspect(kind,variant){
  const shape=plantShape(kind,variant),a=shape.attributes,pos=a.position
  assert.ok(a.anchor,'understory vertices retain the common growth anchor')
  assert.equal(a.anchor.count,pos.count)
  assert.equal(shape.ranges.length,kind==='bramble'?4:3)
  if(kind==='bramble'){
    assert.ok(shape.ranges[3]>shape.ranges[2])
    assert.ok(shape.ranges[3]/3<=4000)
  }
  assert.ok(shape.ranges[0]>0)
  assert.ok(shape.ranges[0]<=shape.ranges[1])
  assert.ok(shape.ranges[1]<=shape.ranges[2])
  assert.ok(shape.ranges.every(n=>n%3===0))

  const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]}
  const organs=new Set(),flowerAnchors=new Map(),fruitAnchors=new Map()
  for(let i=0;i<pos.count;i++){
    for(let k=0;k<3;k++){
      const value=pos.getComponent(i,k)
      assert.ok(Number.isFinite(value),`${kind} vertex ${i} coordinate ${k} is finite`)
      bounds.min[k]=Math.min(bounds.min[k],value)
      bounds.max[k]=Math.max(bounds.max[k],value)
    }
    const organ=a.organ.getX(i)
    organs.add(organ)
    const anchor=key(a.anchor,i)
    if(organ===3)flowerAnchors.set(anchor,(flowerAnchors.get(anchor)??0)+1)
    if(organ===4)fruitAnchors.set(anchor,(fruitAnchors.get(anchor)??0)+1)
  }
  const extents=bounds.max.map((value,i)=>value-bounds.min[i])
  const horizontal=Math.max(extents[0],extents[2])
  const triangles=shape.ranges.map(n=>n/3)
  return {shape,bounds,extents,horizontal,organs,flowerAnchors,fruitAnchors,triangles}
}

test('blackberry and nettle silhouettes stay distinctive, rooted, and within their triangle envelopes',()=>{
  const limits={
    bramble:{far:[285,355],mid:[580,680],near:[1600,2050],height:[1.11,1.23],width:[1.15,1.58]},
    nettle:{far:[55,95],mid:[145,220],near:[560,720],height:[.98,1.09],width:[.50,.75]}
  }
  for(const kind of kinds)for(let variant=0;variant<3;variant++){
    const {shape,bounds,horizontal,organs,flowerAnchors,fruitAnchors,triangles}=inspect(kind,variant)
    const budget=limits[kind]
    for(const [tier,range] of [['far',budget.far],['mid',budget.mid],['near',budget.near]]){
      const value=triangles[{far:0,mid:1,near:2}[tier]]
      assert.ok(value>=range[0]&&value<=range[1],`${kind} ${tier} has ${value} triangles`)
    }
    assert.ok(bounds.max[1]>=budget.height[0]&&bounds.max[1]<=budget.height[1],
      `${kind} variant ${variant} height ${bounds.max[1].toFixed(3)}m`)
    assert.ok(horizontal>=budget.width[0]&&horizontal<=budget.width[1],
      `${kind} variant ${variant} width ${horizontal.toFixed(3)}m`)
    assert.ok(organs.has(1),`${kind} has authored foliage`)
    if(kind==='bramble'){
      assert.ok(organs.has(3),'blackberry blossom petals use the fading blossom organ')
      assert.ok(organs.has(4),'blackberry fruit uses the ripening berry organ')
      assert.ok([...flowerAnchors.values()].some(n=>n>=20),'each blossom is built around a shared anchor')
      assert.ok([...fruitAnchors.values()].some(n=>n>=24),'each berry cluster is built around a shared anchor')
      assert.ok([...flowerAnchors.keys()].some(anchor=>fruitAnchors.has(anchor)),
        'the main blossom and ripening berries share one pedicel anchor')
    }else{
      assert.ok(organs.has(2),'nettle racemes use the narrow, drooping organ')
      assert.equal(organs.has(3),false,'nettle racemes do not become blackberry blossoms')
      assert.equal(organs.has(4),false,'nettle does not produce berries')
    }
    assert.ok(shape.attributes.anchor.array.every(Number.isFinite))
  }
})

test('shape seeds are repeatable and variants change the growth arrangement',()=>{
  for(const kind of kinds){
    const variants=[]
    for(let variant=0;variant<3;variant++){
      const a=plantShape(kind,variant).attributes.position
      assert.deepEqual(a.array,plantShape(kind,variant).attributes.position.array)
      variants.push(a.array)
    }
    assert.notDeepEqual(variants[0],variants[1])
    assert.notDeepEqual(variants[1],variants[2])
  }
})

test('blackberry canes turn smoothly up close and keep their shared attachments',()=>{
  const {attributes:a,index,ranges,nearOffset}=plantShape('bramble',0,722)
  const {position,organ,hinge,anchor}=a
  const p=i=>new Vector3().fromBufferAttribute(position,i)
  function visible(lod){
    const start=lod<2?0:nearOffset
    return new Set(index.array.subarray(start,start+ranges[lod]))
  }
  // Recover the main stalks by their root and curve parameter. No
  // dependency on the order in which the mesh builder emits vertices.
  function canes(lod){
    const paths=new Map()
    for(const i of visible(lod)){
      if(organ.getX(i)!==0||organ.getW(i)!==Math.fround(-.08))continue
      assert.equal(hinge.getW(i),0,'main cane must not shrink on a detail switch')
      const root=key(anchor,i),t=organ.getY(i)
      if(!paths.has(root))paths.set(root,new Map())
      const rings=paths.get(root)
      if(!rings.has(t))rings.set(t,new Vector3())
      rings.get(t).addScaledVector(p(i),1/3)
    }
    assert.equal(paths.size,4)
    return paths
  }
  const coarse=canes(0),fine=canes(2)
  assert.deepEqual(canes(1),coarse)
  assert.deepEqual(canes(3),fine)
  assert.deepEqual(ranges.slice(0,2).map(n=>n/3),[340,668])
  const segments=[]
  for(const [root,rings] of fine){
    assert.equal(coarse.get(root).size,5)
    for(const [t,v] of coarse.get(root))assert.ok(v.distanceTo(rings.get(t))<1e-6)
    const points=[...rings.keys()].sort((a,b)=>a-b).map(t=>rings.get(t))
    let previous
    for(let i=1;i<points.length;i++){
      const side=new Line3(points[i-1],points[i]),tangent=side.delta(new Vector3())
      if(previous)assert.ok(previous.angleTo(tangent)<.37,'abrupt turn at the crest')
      segments.push(side)
      previous=tangent
    }
  }
  const attached=v=>segments.some(s=>s.closestPointToPoint(v,true,new Vector3()).distanceTo(v)<1e-6)
  const joints=new Set()
  let thorns=0
  for(const i of visible(2)){
    if(organ.getX(i)!==0||organ.getY(i)!==0)continue
    const birth=Math.round(100*organ.getW(i))
    if([22,24,30].includes(birth)){
      assert.equal(key(anchor,i),key(hinge,i))
      assert.ok(attached(new Vector3().fromBufferAttribute(hinge,i)))
      joints.add(key(hinge,i))
    }
    // A thorn starts with a pair of vertices across the cane.
    if([19,31,43,55].includes(birth)&&organ.getZ(i)<0){
      assert.ok(attached(p(i).lerp(p(i+1),.5)))
      thorns++
    }
  }
  assert.equal(joints.size,10)
  assert.equal(thorns,16)
})

test('each far prefix keeps a complete silhouette rather than relying on near details',()=>{
  for(const kind of kinds)for(let variant=0;variant<3;variant++){
    const {shape}=inspect(kind,variant),{attributes:a,index,ranges}=shape
    const visible=new Set()
    for(let i=0;i<ranges[0];i++)visible.add(index.getX(i))
    const organs=new Set([...visible].map(i=>a.organ.getX(i)))
    assert.ok(organs.has(0),`${kind} keeps visible stem geometry in its far prefix`)
    assert.ok(organs.has(1),`${kind} keeps visible foliage in its far prefix`)
    if(kind==='bramble'){
      assert.ok(organs.has(3),'late spring blossoms are represented in the far silhouette')
      assert.ok(organs.has(4),'summer berries are represented in the far silhouette')
    }else assert.ok(organs.has(2),'the nettle raceme survives in the far silhouette')
  }
})
