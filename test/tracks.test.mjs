import assert from 'node:assert/strict'
import {test} from 'node:test'
import {float,vec2,vec3} from 'three/tsl'
import {createTrackProfile} from '../src/tracks.js'

const close=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} differs from ${b}`)

test('paired ruts are deterministic, broken at the edges, and centered between vineyard rows',()=>{
  const profile=createTrackProfile({seed:713,rowSpacing:2.25,wear:1,moisture:.43})
  const site=profile.sample(0,8.2)
  const sections=Array.from({length:120},(_,i)=>{
    const z=i*.5-30
    const center=profile.sample(0,z).laneCenterX
    return profile.sample(center+profile.gauge*.5,z)
  })
  const rut=sections.reduce((best,value)=>value.soil>best.soil?value:best,sections[0])
  const grassy=sections.reduce((best,value)=>value.soil<best.soil?value:best,sections[0])
  const median=profile.sample(profile.sample(0,rut.z).laneCenterX,rut.z)
  const stock=profile.sample(profile.rowSpacing*.5,8.2)
  const repeat=profile.sample(profile.rowSpacing,8.2)

  assert.ok(rut.rut>.85)
  assert.ok(rut.soil>.55)
  assert.ok(rut.grass<median.grass*.55)
  assert.ok(rut.height<median.height*.70)
  assert.ok(grassy.soil<.08,'some worn sections should recover into grass')
  assert.ok(site.median>.98)
  assert.ok(site.weeds>.12,'the green center should keep an herb drift')
  assert.ok(stock.rutSoil<.04,'the root row between aisles should remain clear of the rut')
  assert.ok(stock.stockSoil>.98,'the fixed vine stock row should expose dark soil')
  close(site.grass,repeat.grass,.003)
  close(site.height,repeat.height,.003)
  close(site.weeds,repeat.weeds,.003)
  close(site.soil,repeat.soil,.003)
  close(site.lateral,repeat.lateral,.003)
  assert.equal(site.laneIndex+1,repeat.laneIndex)
})

test('high wear stays visible over most of a lane with short grassy recovery breaks',()=>{
  const profile=createTrackProfile({seed:713,rowSpacing:2.25,wear:.82,moisture:.39})
  const samples=[]
  for(let z=-15;z<=15;z+=.05){
    const center=profile.sample(0,z).laneCenterX
    samples.push(profile.sample(center+profile.gauge*.5,z))
  }
  const soil=samples.map(s=>s.soil)
  const worn=soil.filter(value=>value>=.70).length/soil.length
  const recovered=soil.filter(value=>value<.05).length/soil.length
  const gaps=[]
  let start=-1
  for(let i=0;i<soil.length;i++){
    if(soil[i]<.05&&start<0)start=i
    if(soil[i]>=.05&&start>=0){gaps.push((i-start)*.05);start=-1}
  }
  if(start>=0)gaps.push((soil.length-start)*.05)
  assert.ok(worn>=.70&&worn<=.90,`worn coverage ${worn}`)
  assert.ok(recovered>=.10&&recovered<=.20,`green recovery ${recovered}`)
  assert.ok(Math.max(...gaps)<1.7,`longest recovery gap ${Math.max(...gaps)}`)
})

test('three fixed seeds preserve the wear pattern in meadow and vineyard lanes',()=>{
  for(const seed of [713,91,144])for(const rowSpacing of [0,2.25]){
    const profile=createTrackProfile({seed,rowSpacing,wear:.82,moisture:.39})
    const soil=[]
    for(let z=-15;z<=15;z+=.1){
      const center=profile.sample(0,z).laneCenterX
      soil.push(profile.sample(center+profile.gauge*.5,z).soil)
    }
    const worn=soil.filter(value=>value>=.70).length/soil.length
    const recovered=soil.filter(value=>value<.05).length/soil.length
    assert.ok(worn>=.70&&worn<=.90,`seed ${seed}, row ${rowSpacing}, worn ${worn}`)
    assert.ok(recovered>=.08&&recovered<=.20,`seed ${seed}, row ${rowSpacing}, recovery ${recovered}`)
  }
})

test('single meadow tracks curve smoothly, with a low median and tall shoulders',()=>{
  const profile=createTrackProfile({seed:41,wear:.85})
  const middle=profile.sample(0,11)
  const next=profile.sample(0,11.02)
  const center=profile.sample(middle.laneCenterX,11)
  const shoulder=profile.sample(middle.laneCenterX+profile.gauge*.5+profile.width+1,11)

  assert.equal(profile.rowSpacing,0)
  assert.ok(Math.abs(next.trackCenterX-middle.trackCenterX)<.01)
  assert.ok(center.height<shoulder.height*.78)
  assert.ok(shoulder.shoulder>.95)
  assert.ok(middle.weeds>.12)
})

test('wear, moisture, paint and height masks keep placement and soil color aligned',()=>{
  const bare=createTrackProfile({rowSpacing:1.55,wear:0,moisture:0})
  const worn=createTrackProfile({rowSpacing:1.55,wear:1,moisture:.9})
  const lane=bare.sample(0,4.7)
  const center=bare.sample(lane.laneCenterX+bare.gauge*.5,4.7)
  const wornCenter=worn.sample(lane.laneCenterX+worn.gauge*.5,4.7)
  assert.equal(center.soil,0)
  assert.ok(wornCenter.soil>center.soil)
  assert.ok(wornCenter.soil>=0&&wornCenter.soil<=1)

  const painted=createTrackProfile({rowSpacing:2.25,wear:1,paintMaskAt:(x)=>x<.3?0:1,heightMaskAt:()=>.4})
  const hidden=painted.sample(0,6)
  assert.equal(hidden.paint,0)
  assert.equal(hidden.soil,0)
  assert.equal(hidden.grass,0)
  assert.equal(hidden.weeds,0)
  close(hidden.height,painted.sample(0,6).height)
  assert.ok(hidden.height>0)
  assert.ok(hidden.height<1)
})

test('vine stock soil uses fixed row X and blends out between 7 and 32 cm',()=>{
  const profile=createTrackProfile({rowSpacing:2.25,wear:0})
  const stockX=2.5*profile.rowSpacing
  const inner=profile.sample(stockX+.06,5)
  const fade=profile.sample(stockX+.20,5)
  const green=profile.sample(stockX+.33,5)
  const wandered=profile.sample(0,5).laneCenterX

  assert.equal(inner.stockX,stockX)
  assert.ok(inner.stockSoil>.98)
  assert.ok(fade.stockSoil>0&&fade.stockSoil<1)
  assert.equal(green.stockSoil,0)
  assert.ok(Math.abs(wandered)>0,'lane drift must not move the stock row')
  assert.ok(inner.height<green.height)
})

test('callbacks are compatible with TSL node composition and honor explicit paint nodes',()=>{
  const profile=createTrackProfile({rowSpacing:2.25,wear:.8,paintMaskNode:float(.5)})
  assert.equal(typeof profile.grass.densityAt,'function')
  assert.equal(typeof profile.grass.heightScaleAt,'function')
  assert.equal(typeof profile.grass.pigmentAt,'function')
  assert.equal(typeof profile.weeds.densityAt,'function')
  assert.equal(typeof profile.weeds.heightScaleAt,'function')
  const color=profile.groundColorNode(vec2(1,2),vec3(.3,.5,.2),vec3(.35,.22,.11))
  assert.equal(color.isNode,true)
  const alternate=createTrackProfile({rowSpacing:2.25,alleys:'alternate',
    paintMaskNode:xz=>xz.x.add(100).clamp(0,1)})
  assert.equal(alternate.groundColorNode(vec2(1,2),vec3(.3,.5,.2),vec3(.35,.22,.11)).isNode,true)
})

test('defaults adapt to narrow and wide row spacing without changing wheel semantics',()=>{
  const narrow=createTrackProfile({rowSpacing:1.25})
  const normal=createTrackProfile({rowSpacing:2.25})
  const wide=createTrackProfile({rowSpacing:3.2})
  assert.ok(narrow.gauge<normal.gauge&&normal.gauge<wide.gauge)
  assert.ok(narrow.width<normal.width&&normal.width<wide.width)
  for(const p of [narrow,normal,wide]){
    assert.ok(p.gauge>0&&p.width>0)
    const sample=p.sample(0,0)
    for(const key of ['grass','height','weeds','weedHeight','pigment','lateral','rut','soil']){
      assert.ok(Number.isFinite(sample[key]),`${key} is finite`)
    }
    for(const key of ['grass','weeds','rut','soil'])assert.ok(sample[key]>=0&&sample[key]<=1)
  }
})

test('alternate vineyard alleys keep the center grass lane, till the neighbors, and soften at stocks',()=>{
  const rowSpacing=2.25,z=5
  const defaultProfile=createTrackProfile({rowSpacing})
  const grassProfile=createTrackProfile({rowSpacing,alleys:'grass'})
  const alternate=createTrackProfile({rowSpacing,alleys:'alternate'})
  const center=alternate.sample(0,z).laneCenterX
  const grass=alternate.sample(center,z)
  const tilled=alternate.sample(center+rowSpacing,z)
  const grassRut=alternate.sample(center+alternate.gauge*.5,z)
  const tilledRut=alternate.sample(center+rowSpacing+alternate.gauge*.5,z)
  const stock=alternate.sample(rowSpacing*.5,z)
  const solo=createTrackProfile({alleys:'alternate'})
  const soloDefault=createTrackProfile()

  assert.equal(defaultProfile.alleys,'grass')
  assert.equal(grassProfile.alleys,'grass')
  assert.equal(alternate.alleys,'alternate')
  assert.equal(solo.alleys,'grass','alternation only applies to vineyard spacing')
  assert.deepEqual(defaultProfile.sample(0,z),grassProfile.sample(0,z))
  assert.deepEqual(solo.sample(0,z),soloDefault.sample(0,z))
  assert.equal(grass.laneParity,0)
  assert.equal(tilled.laneParity,1)
  assert.equal(grass.alley,0)
  assert.ok(tilled.alley>.98)
  assert.ok(grassRut.rut>.9&&tilledRut.rut>.9,'both alley types keep their tire ruts')
  close(grassRut.rutSoil,tilledRut.rutSoil,.003)
  assert.ok(tilled.soil>=grass.soil+.20)
  assert.ok(tilled.grass<grass.grass*.8)
  assert.ok(tilled.weeds<grass.weeds*.8)
  assert.equal(stock.alley,0)
  assert.ok(stock.stockSoil>.98,'the common stock strip remains soil')
})

test('invalid construction values and callback outputs fail at the sampled site',()=>{
  assert.throws(()=>createTrackProfile({rowSpacing:-1}),RangeError)
  assert.throws(()=>createTrackProfile({wear:1.01}),RangeError)
  assert.throws(()=>createTrackProfile({gauge:0}),RangeError)
  assert.throws(()=>createTrackProfile({width:0}),RangeError)
  assert.throws(()=>createTrackProfile({alleys:'random'}),RangeError)
  assert.throws(()=>createTrackProfile({paintMaskAt:'invalid'}),TypeError)
  assert.throws(()=>createTrackProfile({paintMaskAt:()=>1.2}).sample(0,0),RangeError)
  assert.throws(()=>createTrackProfile({heightMaskAt:()=>NaN}).sample(0,0),TypeError)
})
