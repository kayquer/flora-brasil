import test from 'node:test'
import assert from 'node:assert/strict'
import {plantShape,cropProfiles} from '../src/plants.js'

test('root crops form a broad canopy with an inexpensive far silhouette',()=>{
  for(const [name,budget] of [['potato',[110,430,1300]],['beet',[65,430,1300]]]){
    for(let i=0;i<3;i++){
      const g=plantShape(name,i),a=g.attributes
      const {height}=cropProfiles[name]
      assert.deepEqual(g.ranges,plantShape(name,i).ranges)
      assert.ok(g.ranges.every((n,i)=>n<=3*budget[i]))
      let top=0,span=0
      const flowers=new Set(),fruit=new Set()
      for(let j=0;j<a.position.count;j++){
        const pos=a.position,organ=a.organ.getX(j)
        top=Math.max(top,pos.getY(j))
        assert.ok(pos.getY(j)>-.02)
        if(organ===1&&a.hinge.getW(j)===0)span=Math.max(span,Math.hypot(pos.getX(j),pos.getZ(j)))
        if(organ===3||organ===4){
          const {anchor}=a
          const key=[anchor.getX(j),anchor.getY(j),anchor.getZ(j)].join(',')
          if(organ===3)flowers.add(key)
          else fruit.add(key)
        }
      }
      assert.ok(span>.29, name+' has a filled outer canopy')
      assert.ok(top>height-.07&&top<=height+.025)
      if(name==='potato'){
        assert.ok(flowers.size>=2&&fruit.size>=2)
        assert.ok([...fruit].every(key=>flowers.has(key)))
      }else assert.equal(flowers.size+fruit.size,0)
    }
  }
})
