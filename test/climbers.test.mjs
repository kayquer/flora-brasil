import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {createWallPlant} from 'flora-brasil'
import {getPlantTemplate,getPlantData,getPlantMap} from 'flora-brasil/geometry'
import {trainClimber} from '../src/climber-plan.js'

const species=['ivy','bostonIvy','virginiaCreeper','houseVine','honeysuckle','clematis']
const levels=['stand','far','mid','near']
const wall={type:'wall',height:1.75,depth:.43}
const circle=(x,y)=>Math.hypot(x,y-1.312)-.538
const windowGuide={path:[[-.245,0],[.129,2.563]],clearanceAt:circle}
const ids=p=>p.leaves.map(l=>[l.id,l.size,l.birth,...l.base.toArray(),...l.tip.toArray()])

test('density adds stable leaf sites without moving the scaffold',()=>{
  for(const name of species){
    const from=density=>trainClimber(name,{seed:57,density})
    const a=from(.65),b=from(1.63)
    assert.ok(a.leaves.length&&b.leaves.length>a.leaves.length,name)
    assert.deepEqual(ids(b).slice(0,a.leaves.length),ids(a))
    assert.deepEqual(a.branches[0],b.branches[0])
    assert.equal(from(0).leaves.length,0)
    assert.equal(trainClimber(name,{spread:0}).branches.length,1)
    const few=trainClimber(name,{seed:57,densityAt:(x,y)=>y<.83?0:1})
    assert.ok(few.leaves.length&&few.leaves.every(l=>l.site.q.y>=.83))
    for(const shoot of b.branches){
      for(let j=1;j<shoot.length;j++)assert.ok(shoot[j].t>shoot[j-1].t)
    }
    for(const leaf of b.leaves)assert.ok(leaf.birth>=leaf.site.t&&leaf.birth+.062<=1)
  }
})

test('creeping growth rounds both edges of a real wall, with a pinned foot and no advance spike',()=>{
  const inside=p=>p.y<-.00001||Math.max(p.z,p.y-wall.height,-wall.depth-p.z)<-.00001
  for(const name of species){
    const opts={support:wall,seed:313,density:1.22}
    const stem=trainClimber(name,opts).branches[0]
    assert.ok(stem[0].p.z>.55&&stem[0].p.y<.058)
    assert.ok(stem.some(p=>p.p.z<-.1&&p.p.z>-.3&&p.p.y>=wall.height))
    assert.ok(stem.at(-1).p.z< -wall.depth&&stem.at(-1).p.y<wall.height-.3)
    const p=new Vector3()
    for(const lod of levels){
      const shape=getPlantTemplate(name,{...opts,lod})
      const {position,organ,anchor,hinge}=shape.attributes
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i)
        assert.ok(!inside(p),name+' '+lod+' penetrates the wall at '+p.toArray())
        if(hinge.getW(i)>0){
          assert.ok(organ.getW(i)>=0)
          const joint=p.fromBufferAttribute(anchor,i)
          assert.ok(!inside(joint))
        }
      }
    }
    const empty=getPlantData(name,{...opts,growth:0,lod:'stand'})
    const early=getPlantData(name,{...opts,growth:.07,lod:'mid'})
    assert.equal(empty.index.length,0)
    assert.ok(early.index.length>0&&early.bounds.max[1]<.747,name)
  }
})

test('opening routes protect the actual leaves during growth, wind and tier changes',()=>{
  const p=new Vector3(),joint=new Vector3(),normal=new Vector3(),base=new Vector3()
  for(const name of species){
    const forms=[]
    for(const lod of levels){
      const raw=getPlantTemplate(name,{...windowGuide,seed:57,lod})
      forms.push([raw.shootCount,raw.leafCount,raw.bunchCount,raw.pathLength])
      const {position,organ,hinge,anchor,attachment}=raw.attributes
      for(let j=0;j<position.count;j++){
        const kind=organ.getX(j)
        joint.fromBufferAttribute(hinge,j)
        base.fromBufferAttribute(anchor,j)
        normal.fromBufferAttribute(attachment,j).normalize()
        for(const angle of kind===1||kind===5?[-.26,0,.26]:[0]){
          p.fromBufferAttribute(position,j).sub(joint).applyAxisAngle(normal,angle).add(joint)
          for(const progress of [1,.5]){
            if(progress===.5)p.lerp(base,.5)
            assert.ok(circle(p.x,p.y)>=-1e-5,name+' '+lod+' organ '+kind+' entered the opening')
          }
        }
      }
    }
    assert.ok(forms[0][3]>2.71)
    for(const form of forms)assert.deepEqual(form,forms[0])
  }
})

test('posts retain a helical lead and the runner clears both faces of an outside corner',()=>{
  const r=.075
  for(const name of species){
    for(const support of [{type:'pole',radius:r},{type:'corner'}]){
      const raw=getPlantTemplate(name,{support,seed:17,lod:'near'})
      const {position:p}=raw.attributes
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i)
        const gap=support.type==='pole'?Math.hypot(x,z)-r:Math.max(x,z)
        assert.ok(gap>=-.00001,name+' '+support.type+' penetrated by '+(-gap))
      }
    }
  }
  const main=trainClimber('honeysuckle',{support:{type:'pole',radius:r}}).branches[0]
  assert.ok(main.at(-1).q.x/r>Math.PI*8)
  for(let i=1;i<main.length;i++){
    const p=main[i].p.clone().lerp(main[i-1].p,.5)
    assert.ok(Math.hypot(p.x,p.z)>=r)
  }
})

test('baked supports keep one visible draw per plant and do no sampler work on camera or growth updates',()=>{
  let probes=0
  const supportAt=(x,y,out)=>{
    probes++
    out.position.set(x,y,.035*Math.sin(x*2))
    out.normal.set(-.07*Math.cos(2*x),0,1)
  }
  const plant=createWallPlant({species:'ivy',supportAt,seed:523,distance:36})
  const n=probes
  assert.ok(n>0&&plant.group.children.length===1)
  const camera=new PerspectiveCamera(50,1,.01,100)
  for(const [z,tier] of [[.85,'near'],[4,'mid'],[8,'far'],[19,'stand'],[1,'near']]){
    camera.position.set(0,1,z);camera.lookAt(0,1,0);camera.updateMatrixWorld()
    plant.setGrowth(.8)
    plant.update(camera,z,.77)
    const live=plant.group.children.filter(m=>m.visible)
    assert.equal(live.length,1)
    assert.ok(live[0].name.endsWith(tier))
  }
  assert.equal(probes,n)
  assert.throws(()=>plant.setHeight(3))
  plant.dispose();plant.dispose()
  assert.equal(plant.group.children.length,0)
})

test('winter, berry clusters, fluffy seed heads and affordable distant silhouettes',()=>{
  const map=getPlantMap('climber')
  assert.equal(map.data.length,map.width*map.height*4)
  assert.equal(map.channels.length,4)
  for(const name of species){
    const winter=getPlantData(name,{season:'winter',lod:'mid'})
    const compact=getPlantTemplate(name,{lod:'stand'})
    const near=getPlantTemplate(name,{lod:'near'})
    assert.ok(compact.count<near.count*.24,name)
    assert.equal(compact.leafCount,near.leafCount)
    assert.equal(winter.attributes.organ.includes(1),name==='ivy')
    assert.equal(winter.attributes.organ.includes(4),name==='clematis')
    if(name==='honeysuckle'||name==='clematis'){
      const flower=getPlantData(name,{maturity:.42,lod:'mid'})
      const autumn=getPlantData(name,{maturity:.98,lod:'mid'})
      assert.ok(flower.attributes.organ.includes(3)&&!flower.attributes.organ.includes(4))
      assert.ok(!autumn.attributes.organ.includes(3)&&autumn.attributes.organ.includes(4))
    }
  }
})

test('invalid surface frames, blocked endpoints and density controls fail before upload',()=>{
  for(const opts of [{density:-1},{density:2.1},{drape:1.4},{spread:-.22},{wander:NaN},
    {densityAt:()=>Infinity},{densityAt:'bad'},{support:{type:'wall',depth:.26}},{support:{type:'pole',radius:0}},
    {support:wall,supportAt:()=>{}},{supportAt:(x,y,out)=>out.normal.set(0,0,0)},
    {supportAt:(x,y,out)=>out.position.set(Infinity,0,0)},{...windowGuide,clearanceAt:()=>-.1}]){
    assert.throws(()=>getPlantData('ivy',opts))
  }
})

test('rewinding growth shrinks the draw prefix without replacing buffers',()=>{
  const camera=new PerspectiveCamera(38,1.6,.02,100)
  camera.position.set(0,1.31,4);camera.lookAt(0,1,0);camera.updateMatrixWorld()
  const plant=createWallPlant({species:'ivy',seed:57,support:wall,lod:'mid'})
  const mesh=plant.group.children[0],{index,attributes:a}=mesh.geometry
  const indices=index.array.slice()
  const cost=[]
  for(const g of [.1,.25,.5,.75,1,.25]){
    plant.setGrowth(g);plant.update(camera,g)
    const n=mesh.geometry.drawRange.count
    cost.push(n)
    assert.equal(n%3,0)
    assert.equal(mesh.geometry.index,index)
    assert.deepEqual(index.array,indices)
    for(let i=n;i<index.count;i+=3)assert.ok(a.organ.getW(index.getX(i))>g)
  }
  assert.ok(cost[0]<cost[1]&&cost[1]<cost[2]&&cost[2]<cost[3]&&cost[3]<=cost[4])
  assert.equal(cost[1],cost[5])
  assert.equal(cost[4],index.count)
  plant.dispose()
})

test('an automatic detour does not discard an authored lead before the opening',()=>{
  const path=[[-1.764,0],[-1.52,.244],[-.245,.244],[.129,2.563]]
  const lead=trainClimber('ivy',{path,clearanceAt:circle,wander:0,spread:0}).branches[0]
  assert.ok(lead.some(({q})=>Math.abs(q.x+1.04)<.05&&Math.abs(q.y-.244)<.005))
  assert.ok(lead.every(({q})=>circle(q.x,q.y)>.009))
  assert.ok(lead.at(-1).q.distanceTo(new Vector3(.129,2.563,0))<1e-6)
})
