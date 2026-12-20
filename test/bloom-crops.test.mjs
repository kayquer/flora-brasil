import test from 'node:test'
import assert from 'node:assert/strict'
import {plantShape} from '../src/plants.js'

const species=['flax','buckwheat']
const vectorKey=(attribute,index)=>[
  attribute.getX(index),attribute.getY(index),attribute.getZ(index)
].map(value=>value.toFixed(5)).join(',')

function audit(kind,variant){
  const shape=plantShape(kind,variant),a=shape.attributes,pos=a.position
  assert.ok(a.anchor,'flower heads keep their plant-local growth anchors')
  assert.equal(a.anchor.count,pos.count)
  assert.equal(shape.ranges.length,3)
  assert.ok(shape.ranges[0]>0)
  assert.ok(shape.ranges[0]<=shape.ranges[1]&&shape.ranges[1]<=shape.ranges[2])
  assert.ok(shape.ranges.every(count=>count%3===0))

  const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]}
  const organs=new Set(),flowerAnchors=new Set(),seedAnchors=new Set()
  for(let i=0;i<pos.count;i++){
    for(let k=0;k<3;k++){
      const value=pos.getComponent(i,k)
      assert.ok(Number.isFinite(value),`${kind} vertex ${i} coordinate ${k} is finite`)
      bounds.min[k]=Math.min(bounds.min[k],value)
      bounds.max[k]=Math.max(bounds.max[k],value)
    }
    const organ=a.organ.getX(i),anchor=vectorKey(a.anchor,i)
    organs.add(organ)
    if(organ===3)flowerAnchors.add(anchor)
    if(organ===4)seedAnchors.add(anchor)
  }
  for(let i=0;i<shape.index.count;i+=3){
    const ia=shape.index.getX(i),ib=shape.index.getX(i+1),ic=shape.index.getX(i+2)
    const ax=pos.getX(ia),ay=pos.getY(ia),az=pos.getZ(ia)
    const bx=pos.getX(ib)-ax,by=pos.getY(ib)-ay,bz=pos.getZ(ib)-az
    const cx=pos.getX(ic)-ax,cy=pos.getY(ic)-ay,cz=pos.getZ(ic)-az
    const x=by*cz-bz*cy,y=bz*cx-bx*cz,z=bx*cy-by*cx
    assert.ok(x*x+y*y+z*z>1e-24,`${kind} triangle ${i/3} is nondegenerate`)
  }
  const triangles=shape.ranges.map(count=>count/3)
  const height=bounds.max[1]-bounds.min[1]
  return {shape,organs,flowerAnchors,seedAnchors,triangles,height}
}

test('flax and buckwheat retain their distinct heights, organs and triangle budgets',()=>{
  const limits={
    flax:{far:50,mid:[100,180],near:500,height:[.78,.86]},
    buckwheat:{far:78,mid:[100,180],near:700,height:[.98,1.08]}
  }
  for(const kind of species)for(let variant=0;variant<3;variant++){
    const {shape,organs,flowerAnchors,seedAnchors,triangles,height}=audit(kind,variant)
    const expected=limits[kind]
    assert.ok(triangles[0]<=expected.far,`${kind} far prefix uses ${triangles[0]} triangles`)
    assert.ok(triangles[1]>=expected.mid[0]&&triangles[1]<=expected.mid[1],
      `${kind} mid prefix uses ${triangles[1]} triangles`)
    assert.ok(triangles[2]<=expected.near,`${kind} near prefix uses ${triangles[2]} triangles`)
    assert.ok(height>=expected.height[0]&&height<=expected.height[1],
      `${kind} variant ${variant} height is ${height.toFixed(3)}m`)
    assert.ok(organs.has(0),`${kind} has green or red-blushed stalks`)
    assert.ok(organs.has(1),`${kind} has foliage`)
    assert.ok(organs.has(3),`${kind} has flowers`)
    assert.ok(organs.has(4),`${kind} has mature seed organs`)
    assert.ok([...flowerAnchors].some(anchor=>seedAnchors.has(anchor)),
      'flower and mature seed shapes share the same hinge point')
    assert.ok(shape.index.count===shape.ranges[2])
  }
})

test('the far prefix includes recognizable flowers and seed heads for both crops',()=>{
  for(const kind of species)for(let variant=0;variant<3;variant++){
    const {shape}=audit(kind,variant),{attributes:a,index,ranges}=shape
    const visible=new Set()
    for(let i=0;i<ranges[0];i++)visible.add(index.getX(i))
    const kinds=new Set([...visible].map(i=>a.organ.getX(i)))
    for(const organ of [0,1,3,4])assert.ok(kinds.has(organ),`${kind} far prefix keeps organ ${organ}`)
  }
})

test('fixed variants are deterministic and preserve the crop identity',()=>{
  for(const kind of species){
    const variants=[]
    for(let variant=0;variant<3;variant++){
      const shape=plantShape(kind,variant),position=shape.attributes.position.array
      assert.deepEqual(position,plantShape(kind,variant).attributes.position.array)
      variants.push(position)
    }
    assert.notDeepEqual(variants[0],variants[1])
    assert.notDeepEqual(variants[1],variants[2])
  }
})
