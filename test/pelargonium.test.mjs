import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {getPlantTemplate,getPlantData} from 'flora-brasil/geometry'

const flowers=['trailingPelargonium','uprightGeranium']
const pos=(a,i)=>new Vector3().fromBufferAttribute(a,i)

test('both pelargoniums open single and double blooms around their own receptacles',()=>{
  for(const name of flowers)for(let variant=0;variant<3;variant++){
    const {index,attributes:{position,organ,hinge,tint,normal}}=getPlantTemplate(name,{variant})
    const heads=new Map(),interior=new Map()
    for(let i=0;i<position.count;i++){
      if(organ.getX(i)!==3||organ.getY(i)!==0)continue
      const center=pos(hinge,i),key=center.toArray().join()
      // The packed buds behind each group of flowers have a separate centre.
      if(pos(position,i).distanceToSquared(center)>1e-14)continue
      const head=heads.get(key)??{petals:0,filaments:0}
      heads.set(key,head)
      if(tint.getW(i)>.7){
        head.petals++
        head.face=pos(normal,i)
        assert.ok(pos(position,i+2).sub(center).dot(head.face)>0)
      }else{
        // Each pollen body has a base and a triangular cap. Its centroid
        // is on the inner side of all four or six faces.
        const count=head.filaments++?4:5
        const inside=new Vector3()
        for(let k=i;k<i+count;k++)inside.add(pos(position,k))
        inside.divideScalar(count)
        for(let k=i;k<i+count;k++)interior.set(k,inside)
        assert.ok(pos(position,i+1).sub(center).dot(head.face)>.001)
      }
    }
    let faces=0
    for(let i=0;i<index.count;i+=3){
      const ids=index.array.subarray(i,i+3)
      const inside=interior.get(ids[0])
      if(!inside)continue
      const [a,b,c]=Array.from(ids,k=>pos(position,k))
      assert.ok(b.sub(a).cross(c.sub(a)).dot(a.sub(inside))>0)
      faces++
    }
    assert.equal(faces,heads.size*22)
    const blooms=[...heads.values()]
    assert.equal(blooms.length,name==='uprightGeranium'?54:72)
    assert.deepEqual(new Set(blooms.map(b=>b.petals)),new Set([5,8]))
    assert.ok(blooms.every(b=>b.filaments===5))
    assert.equal(getPlantData(name,{season:'winter',variant}).index.length,0)
  }
})

test('pleated leaf centres meet the stem and the extra rim folds onto the same edge',()=>{
  for(const [name,far,mid] of [[flowers[0],1277,2802],[flowers[1],1910,2808]]){
    const g=getPlantTemplate(name,{seed:231})
    assert.equal(g.ranges[0],3*far)
    assert.ok(g.ranges[1]<=3*mid&&g.count<=3*5800)
    const {position,organ,hinge,anchor}=g.attributes
    let centers=0,rim=0
    for(let i=0;i<position.count;i++){
      if(organ.getX(i)!==1||organ.getY(i)!==.5||organ.getZ(i)!==0)continue
      assert.deepEqual(pos(position,i),pos(hinge,i))
      centers++
    }
    for(let i=g.ranges[1];i<g.count;i+=3){
      const ids=g.index.array.slice(i,i+3)
      if(organ.getX(ids[0])!==1)continue
      const older=ids.filter(i=>hinge.getW(i)<2)
      if(older.length!==2)continue
      const extra=ids.find(i=>hinge.getW(i)===2)
      const midpoint=pos(position,older[0]).lerp(pos(position,older[1]),.5)
      assert.ok(pos(anchor,extra).distanceTo(midpoint)<1e-7)
      assert.ok(pos(position,extra).distanceTo(midpoint)>.001)
      rim++
    }
    assert.ok(centers>35&&rim>=360)
  }
})
