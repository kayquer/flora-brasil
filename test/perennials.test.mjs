import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three/webgpu'
import {plantShape,understoryProfiles} from '../src/plants.js'

const read=(attribute,index)=>new Vector3().fromBufferAttribute(attribute,index)
const keysFor=(geometry,kind)=>{
  const {attributes:{organ,anchor}}=geometry,keys=new Set()
  for(let i=0;i<organ.count;i++)if(organ.getX(i)===kind){
    const p=read(anchor,i)
    keys.add(p.toArray().map(n=>n.toFixed(5)).join(','))
  }
  return keys
}

test('courtyard perennial templates are seeded, rooted and budgeted at each LOD',()=>{
  for(const [kind,budget,height] of [
    ['hollyhock',[220,650,1800],1.90],
    ['sage',[170,650,1800],.66]
  ])for(let variant=0;variant<3;variant++){
    const first=plantShape(kind,variant),again=plantShape(kind,variant)
    assert.deepEqual(first.attributes.position.array,again.attributes.position.array)
    assert.deepEqual(first.index.array,again.index.array)
    assert.equal(first.ranges.length,3)
    assert.deepEqual(first.ranges,[...first.ranges].sort((a,b)=>a-b))
    assert.equal(first.ranges[2],first.index.count)
    for(const [level,count] of first.ranges.entries()){
      assert.equal(count%3,0)
      assert.ok(count/3<=budget[level],`${kind} LOD ${level}: ${count/3} triangles`)
    }
    const {attributes:a}=first
    assert.ok(a.anchor,'flower groups need a shared anchor attribute')
    let top=-Infinity,minY=Infinity,radial=0
    for(let i=0;i<a.position.count;i++){
      const p=read(a.position,i)
      top=Math.max(top,p.y);minY=Math.min(minY,p.y)
      radial=Math.max(radial,Math.hypot(p.x,p.z))
      for(const field of Object.values(a))for(let j=0;j<field.itemSize;j++)
        assert.ok(Number.isFinite(field.getComponent(i,j)),`${kind} ${field.name} contains a nonfinite value`)
    }
    assert.ok(Math.abs(top-height)<.025,`${kind} top ${top}`)
    assert.ok(minY>-.015,`${kind} root dips too far below ground: ${minY}`)
    assert.ok(radial>(kind==='hollyhock'?.34:.27))
    assert.ok(radial<(kind==='hollyhock'?.50:.43))
    assert.ok(keysFor(first,3).size>=(kind==='hollyhock'?5:15))
    assert.ok(keysFor(first,4).size>=(kind==='hollyhock'?5:15))

    const pos=a.position,norm=a.normal
    for(let i=0;i<first.ranges[2];i+=3){
      const ids=[first.index.getX(i),first.index.getX(i+1),first.index.getX(i+2)]
      const [x,y,z]=ids.map(id=>read(pos,id))
      const normal=new Vector3()
      for(const id of ids)normal.add(read(norm,id))
      const area=y.sub(x).cross(z.sub(x))
      const facing=area.dot(normal)
      assert.ok(area.lengthSq()>1e-14,`${kind} variant ${variant} has a degenerate triangle at index ${i}`)
      assert.ok(facing>-1e-8,`${kind} variant ${variant} has a reversed triangle at index ${i}`)
    }
  }
})

test('perennial palettes stay distinct while sharing the configured species dimensions',()=>{
  for(const [kind,height] of [['hollyhock',1.9],['sage',.66]]){
    const profile=understoryProfiles[kind]
    assert.equal(profile.height,height)
    const colors=[0,1,2].map(variant=>plantShape(kind,variant).attributes.tint.array)
    assert.notDeepEqual(colors[0],colors[1])
    assert.notDeepEqual(colors[1],colors[2])
  }
})

test('unknown perennial names fail explicitly',()=>{
  assert.throws(()=>plantShape('tree peony',0),/Unknown crop/)
})
