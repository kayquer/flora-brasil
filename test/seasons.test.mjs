import assert from 'node:assert/strict'
import test from 'node:test'
import {OrthographicCamera} from 'three/webgpu'
import {createGrass,createWildPlant} from 'flora-brasil'
import {getPlantData} from 'flora-brasil/geometry'

function overhead(span=4){
  const camera=new OrthographicCamera(-span,span,span,-span,.01,100)
  camera.position.set(0,8,0)
  camera.up.set(0,0,-1)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld(true)
  return camera
}

function organCounts(data){
  const counts={}
  for(const kind of data.attributes.organ)counts[kind]=(counts[kind]??0)+1
  return counts
}

function organPositions(data,kind){
  const {organ,position}=data.attributes,points=[]
  for(let i=0;i<organ.length;i++)if(organ[i]===kind)
    points.push(...position.subarray(i*3,i*3+3))
  return points
}

function visibleCount(field){
  return field.group.children.filter(mesh=>mesh.visible).length
}

test('spring plants disappear out of season and return through update',()=>{
  const spring=getPlantData('woodAnemone',{season:'spring'})
  const summer=getPlantData('woodAnemone',{season:'summer'})
  assert.ok(spring.index.length>0&&spring.attributes.organ.includes(3))
  assert.equal(summer.index.length,0)
  assert.throws(()=>getPlantData('woodAnemone',{season:'monsoon'}),RangeError)

  const field=createWildPlant({species:'woodAnemone',roots:[{x:0,z:0}],extent:3,season:'summer'})
  const camera=overhead()
  camera.position.y=2
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld(true)
  try{
    field.update(camera,0)
    assert.equal(visibleCount(field),0)
    field.setConditions({season:'spring'})
    field.update(camera,1)
    assert.equal(visibleCount(field),1)
    field.setConditions({season:'summer'})
    field.update(camera,2)
    assert.equal(visibleCount(field),0)
    field.setConditions({season:'spring'})
    assert.throws(()=>field.setConditions({season:'monsoon'}),RangeError)
    field.update(camera,3)
    assert.equal(visibleCount(field),1)
  }finally{field.dispose()}
})

test('cut red clover keeps its crown and regrowth preserves the live root',()=>{
  const full=getPlantData('redClover',{season:'summer'})
  const cut=getPlantData('redClover',{season:'summer',growth:0,cutHeight:.035})
  assert.ok(full.attributes.organ.includes(3))
  assert.ok(!cut.attributes.organ.includes(3))
  assert.deepEqual(organPositions(cut,1),organPositions(full,1))

  const field=createWildPlant({species:'redClover',roots:[{x:0,z:0}],extent:3})
  const camera=overhead()
  const root=()=>{
    const mesh=field.group.children.find(item=>item.visible)
    assert.ok(mesh)
    const attr=mesh.geometry.attributes.root
    return [attr.getX(0),attr.getY(0),attr.getZ(0)]
  }
  try{
    field.update(camera,0)
    const planted=root()
    field.setGrowth(0,.035)
    field.update(camera,1)
    assert.deepEqual(root(),planted)
    field.setGrowth(1)
    field.update(camera,2)
    assert.deepEqual(root(),planted)
  }finally{field.dispose()}
})

test('winter removes leaves, keeps woody growth and leaves only sparse rose hips',()=>{
  const summer=organCounts(getPlantData('shrubRose',{season:'summer',maturity:.9,seed:1}))
  const winter=organCounts(getPlantData('shrubRose',{season:'winter',maturity:.9,seed:1}))
  assert.ok(summer[1]>0)
  assert.equal(winter[1]??0,0)
  assert.ok(winter[0]>0&&winter[2]>0)
  assert.ok(winter[4]>0&&winter[4]<summer[4])

  const currant=organCounts(getPlantData('redCurrant',{season:'winter'}))
  assert.equal(currant[1]??0,0)
  assert.equal(currant[3]??0,0)
  assert.equal(currant[4]??0,0)
  assert.ok(currant[0]>0&&currant[2]>0)
})

test('currants ripen through distinct colours and harvest removes fruit alone',()=>{
  const meanFruitColor=maturity=>{
    const {attributes:{organ,color}}=getPlantData('redCurrant',{season:'summer',maturity})
    const sum=[0,0,0]
    let count=0
    for(let i=0;i<organ.length;i++)if(organ[i]===4){
      for(let c=0;c<3;c++)sum[c]+=color[i*3+c]
      count++
    }
    assert.ok(count>0)
    return sum.map(value=>value/count)
  }
  const green=meanFruitColor(.48),blush=meanFruitColor(.63),ripe=meanFruitColor(.84)
  assert.ok(green[0]<blush[0]&&blush[0]<ripe[0])
  assert.ok(green[1]>blush[1]&&blush[1]>ripe[1])

  const options={season:'summer',maturity:.63}
  const ripePlant=organCounts(getPlantData('redCurrant',options))
  const harvested=organCounts(getPlantData('redCurrant',{...options,fruit:0}))
  assert.ok(ripePlant[4]>0)
  assert.equal(harvested[4]??0,0)
  for(const kind of [0,1,2,3])assert.equal(harvested[kind],ripePlant[kind])
})

test('surfaceAt samples each accepted grass root once and stays idle at a fixed camera',()=>{
  let maskCalls=0,surfaceCalls=0,heightCalls=0
  const field=createGrass({extent:3,distance:11,
    densityAt:()=>{maskCalls++;return .6},
    heightAt:()=>{heightCalls++;return 9},
    surfaceAt(x,z,target){
      surfaceCalls++
      const height=.15*x-.08*z
      if(surfaceCalls%2){
        assert.ok(Number.isNaN(target.height)&&target.normal.isVector3)
        target.height=height
        target.normal.set(-.15,1,.08)
      }else return {height,normal:[-.15,1,.08]}
    }
  })
  const camera=overhead()
  camera.position.y=2
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld(true)
  try{
    field.update(camera,0)
    let roots=0
    for(const mesh of field.group.children){
      if(!mesh.visible)continue
      const {root,ground}=mesh.geometry.attributes
      roots+=mesh.geometry.instanceCount
      for(let i=0;i<mesh.geometry.instanceCount;i++){
        const x=root.getX(i),z=root.getZ(i)
        assert.ok(Math.abs(root.getY(i)-(.15*x-.08*z))<1e-5)
        assert.ok(Math.abs(ground.getX(i)-.15)<1e-6)
        assert.ok(Math.abs(ground.getY(i)+.08)<1e-6)
      }
    }
    assert.ok(roots>0&&maskCalls>surfaceCalls)
    assert.equal(surfaceCalls,roots)
    assert.equal(heightCalls,0)
    const versions=field.group.children.map(mesh=>mesh.geometry.attributes.root.data.version)
    field.update(camera,1)
    assert.equal(surfaceCalls,roots)
    assert.deepEqual(field.group.children.map(mesh=>mesh.geometry.attributes.root.data.version),versions)
  }finally{field.dispose()}
})

test('surfaceAt rejects invalid callbacks and non-upward terrain normals',()=>{
  assert.throws(()=>createGrass({surfaceAt:1}),TypeError)
  const field=createGrass({extent:1,distance:11,surfaceAt:()=>({height:0,normal:[0,0,0]})})
  try{assert.throws(()=>field.update(overhead(),0),/upward normal/)}
  finally{field.dispose()}
})
