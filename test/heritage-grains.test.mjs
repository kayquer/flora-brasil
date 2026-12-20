import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {getPlantTemplate,getPlantData} from 'flora-brasil/geometry'

// Keep the original fields at or below their previous two outer budgets.
// The denser sorghum panicle belongs to a much wider planting lattice.
const limits={
  wheat:[54,158,300],barley:[60,172,330],rye:[48,118,270],oats:[66,166,350],buckwheat:[78,158,700],
  spelt:[54,130,260],einkorn:[54,130,270],emmer:[54,150,320],triticale:[60,150,330],
  millet:[68,166,760],foxtailMillet:[66,172,580],sorghum:[145,250,900]
}
const from=(a,i)=>new Vector3().fromBufferAttribute(a,i)

test('seeded spikes and panicles stay within canopy and lattice budgets',()=>{
  const a=new Vector3(),u=new Vector3(),v=new Vector3(),n=new Vector3()
  for(const [key,limit] of Object.entries(limits))for(let variant=0;variant<3;variant++){
    const g=getPlantTemplate(key,{variant,seed:[0,713,142137][variant]})
    const {profile}=g.info,{position,normal,organ}=g.attributes
    const triangles=g.ranges.map(n=>n/3)
    assert.ok(triangles.every((n,i)=>n<=limit[i]),key+' '+triangles)
    assert.ok(triangles[0]/(profile.rowSpacing*profile.spacing)<5500,key+' distant triangles per square metre')
    let top=0
    const silhouette=new Set()
    for(let i=0;i<g.count;i+=3){
      const x=g.index.getX(i),y=g.index.getX(i+1),z=g.index.getX(i+2)
      if(i<g.ranges[0])silhouette.add(organ.getX(x))
      a.fromBufferAttribute(position,x)
      u.fromBufferAttribute(position,y).sub(a)
      v.fromBufferAttribute(position,z).sub(a)
      top=Math.max(top,a.y,a.y+u.y,a.y+v.y)
      u.cross(v)
      n.fromBufferAttribute(normal,x).add(v.fromBufferAttribute(normal,y)).add(v.fromBufferAttribute(normal,z))
      assert.ok(u.lengthSq()>1e-20&&u.dot(n)>=-1e-10,key+' winding at '+i/3)
    }
    assert.ok(silhouette.has(key==='buckwheat'?3:2),key+' distant head')
    assert.ok(top>profile.height*.91&&top<profile.height*1.17,key+' height '+top)
  }
})

test('awns emerge with their own glume and keep its pivot through the distance transition',()=>{
  for(const name of ['wheat','barley','rye','spelt','einkorn','emmer','triticale','foxtailMillet']){
    const {attributes:{position,organ,hinge}}=getPlantTemplate(name,{seed:97,variant:2})
    const tips=new Map()
    let count=0
    for(let i=0;i<position.count;i++){
      if(hinge.getW(i)===0)continue
      const group=[hinge.getX(i),hinge.getY(i),hinge.getZ(i),hinge.getW(i),organ.getW(i)].join()
      if(organ.getX(i)===2&&organ.getY(i)===1)tips.set(group,from(position,i))
      if(organ.getX(i)!==5||organ.getY(i)!==0||organ.getZ(i)!==-1)continue
      const base=from(position,i).lerp(from(position,i+1),.5)
      assert.ok(tips.get(group)?.distanceTo(base)<2e-7,name+' detached awn')
      count++
    }
    assert.ok(count>=5)
  }
})

test('buckwheat trades five-lobed blossom sprays for triangular nuts at the same nodes',()=>{
  const joints=(maturity,part)=>{
    const {organ,joint}=getPlantData('buckwheat',{maturity}).attributes
    const nodes=new Set()
    for(let i=0;i<organ.length;i++)if(organ[i]===part)nodes.add(joint.slice(3*i,3*i+3).join())
    return nodes
  }
  const spring=joints(.45,3)
  assert.ok(spring.size>=8)
  assert.deepEqual(joints(1,4),spring)
  assert.equal(joints(1,3).size,0)
  assert.equal(joints(.45,4).size,0)
})
