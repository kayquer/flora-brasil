import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {getPlantData,getPlantTemplate,plantCatalog} from 'flora-brasil/geometry'

const lift=['onion','leek','garlic','turnip','swede','fodderBeet','radish','gardenRadish',
  'skirret','parsnip','salsify','horseradish']
const head=['chives','savoy','redCabbage','kale','kohlrabi','brusselsSprouts','cauliflower']

function points({attributes:{position,organ}},part){
  const out=[]
  for(let i=0;i<organ.length;i++)if(organ[i]===part){
    const j=i*3
    if(part!==2||position[j+1]>=0)out.push(position[j],position[j+1],position[j+2])
  }
  return out
}

test('showing the cutaway keeps every exposed shoulder and leaf in place as roots fill',()=>{
  for(const species of lift)for(const [lod,maturity] of [['near',.28],['mid',.72],['stand',1]]){
    const options={seed:257,lod,maturity}
    const top=getPlantData(species,options)
    const section=getPlantData(species,{...options,underground:true})
    assert.equal(plantCatalog[species].profile.harvest,'lift')
    assert.ok(!top.attributes.organ.includes(10))
    assert.ok(section.attributes.organ.includes(10))
    assert.ok(section.bounds.min[1]<top.bounds.min[1],species)
    for(const id of [1,2]){
      const group=points(top,id)
      assert.ok(group.length,species)
      assert.deepEqual(points(section,id),group,species+' '+lod)
    }
    assert.equal(getPlantData(species,{...options,fruit:0,underground:true}).index.length,0)
  }
})

test('cutting the head removes upper leaves, buds and chive umbels while leaving the base',()=>{
  for(const species of head)for(const lod of ['near','stand']){
    const ready=getPlantData(species,{lod}),cut=getPlantData(species,{lod,fruit:0})
    assert.equal(plantCatalog[species].profile.harvest,'head')
    assert.ok(ready.attributes.organ.includes(2),species)
    assert.equal(ready.attributes.organ.includes(9),species==='kale'||species==='kohlrabi')
    assert.ok(cut.attributes.organ.includes(1))
    assert.ok(!cut.attributes.organ.includes(2)&&!cut.attributes.organ.includes(9))
    assert.deepEqual(points(ready,1),points(cut,1))
  }
})

test('skirret grows separate spindles around a shared rootstock',()=>{
  for(let variant=0;variant<3;variant++){
    const {attributes:{organ,position,normal,hinge}}=getPlantTemplate('skirret',{underground:true,variant})
    const rootTips=new Set(),joints=new Set()
    for(let i=0;i<organ.count;i++){
      if(organ.getX(i)!==10)continue
      joints.add([hinge.getX(i),hinge.getY(i),hinge.getZ(i)].join())
      if(organ.getY(i)===1&&normal.getY(i)===-1&&position.getY(i)<-.084){
        rootTips.add([position.getX(i),position.getZ(i)].join())
      }
    }
    assert.equal(joints.size,1)
    assert.equal(rootTips.size,8+variant)
  }
})

// The fine triangles of every ring and leaf settle on the matching coarse
// surface. Other close organs collapse completely before leaving the draw.
function area(mesh,begin,end,fold,fill=1){
  const {index,attributes:{hinge,position,anchor,organ}}=mesh
  const p=new Vector3(),u=new Vector3(),v=new Vector3(),base=new Vector3()
  function point(out,offset){
    const i=index.getX(offset)
    out.fromBufferAttribute(fold&&hinge.getW(i)===2?anchor:position,i)
    if(fill<1&&organ.getX(i)===10)out.lerp(base.fromBufferAttribute(hinge,i),1-fill)
    return out
  }
  let sum=0
  for(let i=begin;i<end;i+=3){
    point(p,i)
    sum+=point(u,i+1).sub(p).cross(point(v,i+2).sub(p)).length()
  }
  return sum
}

function outline(mesh,start,count){
  const {position:p}=mesh.attributes
  let height=0,left=0,right=0,front=0,back=0
  for(let i=start;i<start+count;i++){
    const v=mesh.index.getX(i)
    height=Math.max(height,p.getY(v))
    left=Math.min(left,p.getX(v));right=Math.max(right,p.getX(v))
    front=Math.min(front,p.getZ(v));back=Math.max(back,p.getZ(v))
  }
  return {height,width:Math.hypot(right-left,back-front)}
}

test('kitchen details fold into their coarse faces and stay inside their triangle budgets',()=>{
  for(const species of [...lift,...head])for(let variant=0;variant<3;variant++){
    const options={seed:713,variant}
    const near=getPlantTemplate(species,options),[far,mid]=near.ranges
    const stand=getPlantTemplate(species,{...options,lod:'stand'})
    assert.ok(stand.count<=330*3&&stand.count<far,species+' stand')
    assert.ok(far<=800*3&&mid<=1450*3&&near.count<=7300*3,species)
    const full=outline(near,near.start,near.count)
    for(const reduced of [outline(near,0,far),outline(stand,stand.start,stand.count)]){
      assert.ok(Math.abs(reduced.height/full.height-1)<.09,species+' crown height')
      assert.ok(Math.abs(reduced.width/full.width-1)<.17,species+' crown span')
    }
    for(const mesh of lift.includes(species)?[near,getPlantTemplate(species,{...options,underground:true})]:[near]){
      assert.ok(mesh.count<=7300*3)
      for(const fill of mesh.underground?[.31,1]:[1]){
        const coarse=area(mesh,0,mesh.start,false,fill)
        const fine=area(mesh,mesh.ranges[1],mesh.index.count,true,fill)
        assert.ok(coarse>0&&Math.abs(fine/coarse-1)<1e-5,species+' folded area')
      }
    }
  }
})
