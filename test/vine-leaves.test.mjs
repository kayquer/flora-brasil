import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {vineTemplate} from '../src/vine-form.js'

function blades(g){
  const {spur,position,organ}=g.attributes,leaves=[]
  let leaf
  for(let i=0;i<spur.count;i++){
    if(spur.getW(i)!==2){leaf=null;continue}
    const u=(organ.getX(i)-.5)/.72,v=(organ.getY(i)-.19)/.79
    const p=new Vector3().fromBufferAttribute(position,i)
    if(!leaf){
      leaf={start:i,base:p,points:[],faces:0,edges:new Map()}
      leaves.push(leaf)
    }
    leaf.points.push({u,v,p})
    if(Math.abs(u)<1e-6&&Math.abs(v-.46)<1e-6)leaf.rib=p
    if(Math.abs(v-1)<1e-6)leaf.tip=p
  }
  return leaves
}

test('the arch of the main vein has the same span and rise at both close distances',()=>{
  for(const style of ['arch','lyre','y'])for(let variant=0;variant<3;variant++){
    const [far,mid,near]=[0,1,2].map(level=>blades(vineTemplate(variant,level,style)))
    assert.equal(far.length,style==='lyre'?108:72)
    assert.equal(mid.length,far.length)
    assert.equal(near.length,far.length)
    for(const [i,{base,rib,tip}] of near.entries()){
      assert.deepEqual(mid[i].rib,rib)
      for(const row of [far,mid]){
        assert.deepEqual(row[i].base,base)
        assert.deepEqual(row[i].tip,tip)
      }
      const chord=base.clone().lerp(tip,.46)
      const bow=rib.distanceTo(chord)/base.distanceTo(tip)
      assert.ok(bow>.038&&bow<.24)
    }
  }
})

test('lobes form a single blade with an open petiole notch and no folded-over teeth',()=>{
  for(const level of [0,1,2]){
    const g=vineTemplate(0,level,'arch')
    const leaves=blades(g),ids=g.index.array
    const owners=[]
    for(const leaf of leaves)for(let k=0;k<leaf.points.length;k++)owners[leaf.start+k]=leaf
    for(let i=0;i<ids.length;i+=3){
      const leaf=owners[ids[i]]
      if(!leaf)continue
      leaf.faces++
      const tri=Array.from(ids.subarray(i,i+3),v=>v-leaf.start)
      const [a,b,c]=tri.map(k=>leaf.points[k])
      assert.ok((b.u-a.u)*(c.v-a.v)>(b.v-a.v)*(c.u-a.u))
      for(let j=0;j<3;j++){
        const l=tri[j],r=tri[(j+1)%3]
        const key=Math.min(l,r)+'/'+Math.max(l,r)
        leaf.edges.set(key,1+(leaf.edges.get(key)??0))
      }
    }
    for(const {points,edges,faces} of leaves){
      const rim=[]
      for(const [edge,count] of edges){
        assert.ok(count<=2)
        if(count===1&&edge.startsWith('0/'))rim.push(points[+edge.slice(2)])
      }
      assert.equal(rim.length,2)
      assert.ok(rim[0].u*rim[1].u<0&&rim.every(p=>p.v<0))
      assert.ok(faces<=[8,22,54][level])
      assert.equal(points.length-edges.size+faces,1)
    }
  }
})
