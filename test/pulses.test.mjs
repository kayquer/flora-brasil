import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {plantCatalog,getPlantData,getPlantTemplate} from 'flora-brasil/geometry'
import {pulseProfiles} from '../src/pulses.js'
import {industrialProfiles} from '../src/industrial.js'

const crops={...pulseProfiles,...industrialProfiles}
const key=(a,i)=>[a.getX(i),a.getY(i),a.getZ(i)].join(',')

test('pulse and speciality crops retain foliage, seed and blossom in the field budget',()=>{
  const p=new Vector3(),u=new Vector3(),v=new Vector3(),n=new Vector3()
  for(const [name,profile] of Object.entries(crops))for(let variant=0;variant<3;variant++){
    const {index,attributes,ranges}=getPlantTemplate(name,{variant,seed:1731})
    const {position,organ,anchor,normal}=attributes
    const pulse=Object.hasOwn(pulseProfiles,name)
    const limits=pulse?[120,330,1500]:
      name==='fullersTeasel'?[240,390,2250]:[150,400,1700]
    assert.equal(plantCatalog[name].profile,profile)
    assert.ok(ranges.every((count,i)=>count<=limits[i]*3),name+' detail budgets')
    const parts=new Set()
    let cover=0
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
      p.fromBufferAttribute(position,a)
      u.fromBufferAttribute(position,b).sub(p)
      v.fromBufferAttribute(position,c).sub(p)
      u.cross(v)
      assert.ok(u.lengthSq()>1e-24,name+' finite nondegenerate face')
      if(i<ranges[0]){
        parts.add(organ.getX(a))
        if(organ.getX(a)===1)cover+=Math.abs(u.y)*.5
      }else{
        // A whole secondary organ must recede to one joint at its cutoff.
        p.fromBufferAttribute(anchor,a)
        assert.ok(v.fromBufferAttribute(anchor,b).equals(p)&&v.fromBufferAttribute(anchor,c).equals(p),name)
      }
      n.fromBufferAttribute(normal,a)
      n.add(v.fromBufferAttribute(normal,b)).add(v.fromBufferAttribute(normal,c))
      assert.ok(u.dot(n)>-1e-9,name+' face orientation')
    }
    assert.deepEqual(parts,new Set([0,1,3,4]),name+' distant organs')
    // Projected blade area per lattice cell, before the distant width gain.
    // This catches empty stems and a soil band at the middle cutoff.
    assert.ok(cover/(profile.rowSpacing*profile.spacing)>(pulse?.30:.14),name+' ground cover')
  }
})

test('flowering and ripening share stalks, including through the public far export',()=>{
  for(const name of Object.keys(crops)){
    const pose=maturity=>getPlantData(name,{lod:'far',maturity,seed:71}).attributes
    const green=pose(0),bloom=pose(.47),dry=pose(1)
    assert.ok(!green.organ.includes(3)&&!green.organ.includes(4),name)
    assert.ok(bloom.organ.includes(3)&&dry.organ.includes(4),name)
    assert.ok(!dry.organ.includes(3),name+' flowers are gone at full maturity')
    const stem=({organ,position})=>position.filter((_,i)=>organ[Math.floor(i/3)]===0)
    assert.deepEqual(stem(dry),stem(green),name+' persistent support')
  }
})

test('upright broad beans and pendant peas form on their own blossom nodes',()=>{
  for(const name of ['fieldBean','pea','lentil','soybean']){
    const {organ,position,hinge}=getPlantTemplate(name).attributes
    const flowers=new Set(),pods=new Set()
    let tips=0
    for(let i=0;i<organ.count;i++){
      if(organ.getX(i)===3)flowers.add(key(hinge,i))
      if(organ.getX(i)!==4)continue
      pods.add(key(hinge,i))
      if(organ.getY(i)!==1)continue
      const reach=position.getY(i)-hinge.getY(i)
      assert.ok(name==='fieldBean'?reach>.025:reach<-.003,name+' pod direction')
      tips++
    }
    assert.deepEqual(pods,flowers,name+' pod attachments')
    assert.ok(tips>=6,name+' close fruit')
  }
})

test('teasel florets retire into individual sockets around the seed head',()=>{
  const {organ,hinge}=getPlantTemplate('fullersTeasel').attributes
  const sockets=new Set()
  for(let i=0;i<organ.count;i++)if(organ.getX(i)===3)sockets.add(key(hinge,i))
  assert.ok(sockets.size>=70,'distinct receptacles across main and side heads')
})
