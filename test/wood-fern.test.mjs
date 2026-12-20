import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {getPlantTemplate} from 'flora-brasil/geometry'

// Compare each leaflet's actual surface area just before and just after
// a tier change. A second skin or a detached tooth changes this sum.
function areas(template,level){
  const {attributes:{position,hinge,anchor,organ},index,start,count}=template
  const p=new Vector3(),q=new Vector3(),r=new Vector3(),joint=new Vector3()
  const areas=new Map()
  function place(out,i){
    return out.fromBufferAttribute(hinge.getW(i)>level?anchor:position,i)
  }
  for(let i=start;i<start+count;i+=3){
    const a=index.getX(i)
    if(organ.getX(a)!==1)continue
    place(p,a)
    place(q,index.getX(i+1)).sub(p)
    place(r,index.getX(i+2)).sub(p)
    const area=q.cross(r).length()*.5
    if(area<1e-12)continue
    const id=joint.fromBufferAttribute(hinge,a).toArray().join()
    areas.set(id,(areas.get(id)??0)+area)
  }
  return areas
}

test('wood fern folds into the same leaflet at both distance boundaries',()=>{
  for(const seed of [0,715])for(let variant=0;variant<3;variant++){
    const [far,mid,near]=['far','mid','near'].map(lod=>getPlantTemplate('woodFern',{seed,variant,lod}))
    assert.equal(far.count/3,240)
    assert.ok(mid.count/3<=840)
    assert.ok(near.count/3<=4000)
    assert.ok(near.start>0&&near.start+near.count===near.index.count)
    for(const [a,b] of [[far,mid],[mid,near]]){
      const simple=areas(a,a.level),folded=areas(b,a.level)
      assert.ok(simple.size>100)
      assert.equal(simple.size,folded.size)
      for(const [joint,area] of simple)assert.ok(Math.abs(area-folded.get(joint))<1e-7,joint)
    }
  }
})

test('the long primary leaflets arch out of their distant faces',()=>{
  const {attributes:{position,hinge,organ},index,nearOffset}=getPlantTemplate('woodFern')
  const v=i=>new Vector3().fromBufferAttribute(position,i)
  const p=new Vector3(),ribs=new Map()
  for(let i=0;i<position.count;i++){
    if(organ.getX(i)!==1||organ.getZ(i)!==0||hinge.getW(i)!==2)continue
    ribs.set(p.fromBufferAttribute(hinge,i).toArray().join(),v(i))
  }
  let raised=0
  for(let i=0;i<nearOffset;i+=3){
    const a=index.getX(i),base=v(a)
    const n=v(index.getX(i+1)).sub(base).cross(v(index.getX(i+2)).sub(base)).normalize()
    const rib=ribs.get(p.fromBufferAttribute(hinge,a).toArray().join())
    assert.ok(rib)
    if(rib.sub(base).dot(n)>.001)raised++
  }
  assert.ok(raised>90)
})
