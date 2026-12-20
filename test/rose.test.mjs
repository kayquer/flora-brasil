import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {createWallPlant} from 'flora-brasil'
import {getPlantData,getPlantTemplate} from 'flora-brasil/geometry'

const path=[[-.94,0],[-.94,1.48],[-.86,1.83],[-.65,2.14],[-.36,2.37],[0,2.45],
  [.36,2.37],[.65,2.14],[.86,1.83],[.94,1.48],[.94,0]]
const clearanceAt=(x,y)=>Math.hypot(x,Math.max(0,y-1.48))-.84
const options={path,bloom:'pink',seed:247,variant:1,growth:1,maturity:.48,clearanceAt}
const tiers=['near','mid','far','stand']

function clipY(poly,y,above){
  const out=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],ia=above?a[1]>=y:a[1]<=y,ib=above?b[1]>=y:b[1]<=y
    if(ia)out.push(a)
    if(ia!==ib)out.push([a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]),y])
  }
  return out
}
function distanceToEdge(p,a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy
  const t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d)):0
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
}
function contains(poly,p){
  let area=0,pos=false,neg=false
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length]
    area+=a[0]*b[1]-b[0]*a[1]
    const cross=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
    pos ||= cross>1e-10;neg ||= cross< -1e-10
  }
  return Math.abs(area)>1e-12&&!(pos&&neg)
}
function triangleEntersGate(points){
  const jamb=clipY(clipY(points,0,true),1.48,false),xs=jamb.map(p=>p[0])
  if(xs.length&&Math.min(...xs)<.8395&&Math.max(...xs)>-.8395)return true
  const cap=clipY(points,1.48,true),center=[0,1.48]
  return cap.length>0&&(contains(cap,center)||cap.some((p,i)=>distanceToEdge(center,p,cap[(i+1)%cap.length])<.8395))
}
function assertClear(data,lod){
  const {position}=data.attributes
  for(let i=0;i<data.index.length;i+=3){
    const triangle=[0,1,2].map(k=>{const n=data.index[i+k]*3;return [position[n],position[n+1]]})
    assert.equal(triangleEntersGate(triangle),false,`${lod} triangle ${i/3} enters the arch or jamb opening`)
  }
}
function flowers(data){
  const color=data.attributes.color,organ=data.attributes.organ,mean=[0,0,0];let count=0
  for(let i=0;i<organ.length;i++)if(organ[i]===3){for(let k=0;k<3;k++)mean[k]+=color[i*3+k];count++}
  return {count,mean:mean.map(v=>v/Math.max(1,count))}
}
const brightness=({mean})=>mean[0]+mean[1]+mean[2]
const colorGap=(a,b)=>Math.hypot(...a.mean.map((v,i)=>v-b.mean[i]))

test('climbing rose keeps roots and blooms at every distance without crossing an arched gate',()=>{
  for(const lod of tiers){
    const data=getPlantData('climbingRose',{...options,lod}),{position,organ}=data.attributes
    assert.ok(data.index.length,`${lod} geometry is present`)
    assert.equal(data.material.organs[1],'leaf');assert.equal(data.material.organs[3],'flower')
    assert.ok(organ.includes(1)&&organ.includes(3),`${lod} retains leaves and flowers`)
    assert.ok([...organ].some((part,i)=>part===0&&Math.hypot(position[3*i]-path[0][0],position[3*i+1])<.08),
      `${lod} retains the planted root`)
    assertClear(data,lod)
  }
})

test('bloom palettes and maturity affect flower color, while winter keeps only the woody frame',()=>{
  const pink=getPlantData('climbingRose',{...options,lod:'near'}),cream=getPlantData('climbingRose',{...options,bloom:'cream',lod:'near'}),
    red=getPlantData('climbingRose',{...options,bloom:'red',lod:'near'})
  const p=flowers(pink),c=flowers(cream),r=flowers(red)
  assert.ok(p.count&&c.count&&r.count)
  assert.ok(colorGap(p,c)>.02&&colorGap(p,r)>.02&&colorGap(c,r)>.02,'each bloom choice has its own palette')
  assert.ok(brightness(c)>brightness(r)+.05,'cream flowers are brighter than red flowers')
  const young=flowers(getPlantData('climbingRose',{...options,lod:'near',maturity:.08}))
  const autumn=getPlantData('climbingRose',{...options,lod:'near',maturity:1})
  assert.ok(young.count<p.count)
  assert.equal(flowers(autumn).count,0)
  assert.ok(autumn.attributes.organ.includes(4)&&!pink.attributes.organ.includes(4))
  assert.equal(autumn.material.organs[4],'hip')
  const winter=getPlantData('climbingRose',{...options,lod:'near',season:'winter'})
  assert.ok(winter.attributes.organ.includes(0))
  assert.equal(winter.attributes.organ.includes(1),false)
  assert.equal(winter.attributes.organ.includes(3),false)
})

test('full wind sweeps, growth poses and masked stems preserve the clear opening',()=>{
  const keys=d=>{
    const pivots=new Set()
    const {hinge,organ,position}=d.attributes
    for(let i=0;i<organ.count;i++){
      const part=organ.getX(i)
      const x=hinge.getX(i),y=hinge.getY(i)
      if(part===3)pivots.add([x,y,hinge.getZ(i)].join('/'))
      if(part===1){
        const radius=Math.hypot(position.getX(i)-x,position.getY(i)-y)
        assert.ok(clearanceAt(x,y)>radius,'rotated leaf cannot enter the opening')
      }
    }
    return pivots
  }
  let previous=Infinity,centers
  for(const lod of tiers){
    const raw=getPlantTemplate('climbingRose',{...options,lod})
    const heads=keys(raw)
    centers??=heads
    assert.deepEqual(heads,centers)
    assert.equal(raw.bloomCount,heads.size)
    assert.ok(raw.count<previous)
    previous=raw.count
    const moving=getPlantData('climbingRose',{...options,lod,growth:.61,maturity:.78})
    assertClear(moving,lod)
    assertClear(getPlantData('climbingRose',{...options,lod,maturity:.22}),lod)
  }
  const clipped=getPlantData('climbingRose',{...options,path:[[-.98,0],[-.98,1.3],[.95,1.3]]})
  assertClear(clipped,'truncated guide')
  assert.ok(clipped.bounds.max[0]<-.84)
  const masked=getPlantData('climbingRose',{...options,clearanceAt:()=>-1})
  assert.equal(masked.index.length,0)
  assert.throws(()=>getPlantData('climbingRose',{bloom:'tan'}))
  assert.throws(()=>getPlantData('climbingRose',{clearanceAt:()=>NaN}))
})

test('a freestanding rose can face sideways, change seasons and use a single distant mesh',()=>{
  const camera=new PerspectiveCamera(46,1,.01,80)
  for(const quality of [0,1]){
    let probes=0
    const plant=createWallPlant({...options,species:'climbingRose',quality,
      normal:[1,0,0],origin:[1,0,1],clearanceAt(x,y){probes++;return clearanceAt(x,y)}})
    const count=probes
    assert.equal(plant.group.children.length,1)
    assert.ok(plant.group.children[0].name.endsWith('stand'))
    assert.ok(plant.outline.blooms>0&&probes>0)
    for(const [x,tier] of [[3,quality?'near':'mid'],[13,'far'],[21,'stand']]){
      camera.position.set(x,1,1);camera.lookAt(1,1,1)
      plant.setConditions({maturity:.75,wetness:.2})
      plant.update(camera,1,.58)
      const active=plant.group.children.filter(m=>m.visible)
      assert.equal(active.length,1)
      assert.ok(active[0].name.endsWith(tier))
    }
    assert.equal(count,probes)
    assert.throws(()=>plant.setHeight(4))
    plant.dispose()
  }
  const compact=createWallPlant({...options,species:'climbingRose',lod:'stand'})
  assert.equal(compact.group.children.length,1)
  assert.ok(compact.group.children[0].name.endsWith('stand'))
  compact.dispose()
})
