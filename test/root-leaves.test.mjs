import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {plantShape} from '../src/plants.js'

const point=(a,i)=>new Vector3().fromBufferAttribute(a,i)
const mean=(a,i)=>point(a,i).lerp(point(a,i+1),.5)
const near=(a,b)=>a.distanceTo(b)<1e-6

test('potato leaflets follow their petiole at intermediate distances',()=>{
  const {position,organ,anchor,hinge}=plantShape('potato').attributes
  let stalk,checked=0,young=0
  for(let i=0;i<position.count;i++){
    if(organ.getX(i)!==1||organ.getY(i)!==0)continue
    if(organ.getZ(i)===-1){
      stalk={start:mean(position,i),end:mean(position,i+2),base:point(anchor,i),level:hinge.getW(i)}
      continue
    }
    if(organ.getZ(i)!==0)continue
    const base=point(hinge,i),joint=point(anchor,i)
    assert.ok(near(base,point(position,i)))
    if(organ.getW(i)>.15){
      assert.ok(base.y>.56)
      assert.ok(joint.y===0||near(joint,base))
      young++
      continue
    }
    if(hinge.getW(i)>stalk.level){
      // A late pair grows from an already extended petiole.
      assert.ok(near(joint,base))
      continue
    }
    const t=base.distanceTo(stalk.start)/stalk.start.distanceTo(stalk.end)
    assert.ok(t>0&&t<1)
    for(const f of stalk.level?[0,.37,1]:[1]){
      const a=stalk.base.clone().lerp(stalk.start,f),b=stalk.base.clone().lerp(stalk.end,f)
      assert.ok(near(a.lerp(b,t),joint.clone().lerp(base,f)))
    }
    checked++
  }
  assert.equal(checked,39)
  assert.equal(young,4)
})

test('outer blades stay folded and the curled margins keep their winding',()=>{
  for(const name of ['beet','potato'])for(const seed of [0,1,11,189])for(let v=0;v<3;v++){
    const {index,attributes:{position:p,organ,hinge,normal,anchor}}=plantShape(name,v,seed)
    let folded=0,leaves=0
    for(let i=0;i<p.count;i++){
      if(organ.getX(i)!==1||organ.getY(i)!==0||organ.getZ(i)!==0)continue
      const root=point(p,i),left=point(p,i+1),right=point(p,i+2)
      if(name==='beet'&&hinge.getW(i)>0){
        assert.ok(near(point(anchor,i),new Vector3(0,-.008,0)))
      }
      let end=i+2
      while(end<p.count&&organ.getY(end)<1)end++
      const axis=point(p,end).sub(root)
      const plane=axis.cross(right.sub(left)).normalize()
      if(Math.abs(left.sub(root).dot(plane))>.001)folded++
      leaves++
    }
    assert.equal(leaves,name==='beet'?14:79)
    assert.ok(folded>leaves*.67)
    for(let i=0;i<index.count;i+=3){
      const ids=index.array.subarray(i,i+3)
      if(organ.getX(ids[0])!==1)continue
      const [a,b,c]=Array.from(ids,k=>point(p,k))
      const [u,v,w]=Array.from(ids,k=>point(normal,k))
      assert.ok(b.sub(a).cross(c.sub(a)).dot(u.add(v).add(w))>0)
    }
  }
})
