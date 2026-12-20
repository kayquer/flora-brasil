import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {BufferAttribute,BufferGeometry,Group,Matrix4,Mesh,PerspectiveCamera} from 'three'
import {createSurfaceCover,createSurfaceProxy,surfaceProfiles} from 'flora-brasil'
import {mossHabitat} from '../lab/moss-habitats.js'

// A small, self-contained GLB with two primitives, one mirrored. Generate
// it in memory so the test needs neither a network nor a model download.
const positions=new Float32Array([-.25,-.5,0,.25,-.5,0,.25,.5,0,-.25,.5,0])
const indices=new Uint16Array([0,1,2,0,2,3])
function sample(){
  const bin=Buffer.concat([Buffer.from(positions.buffer),Buffer.from(indices.buffer)])
  const doc={
    asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],
    nodes:[{mesh:0,translation:[-.25,0,0]},{mesh:0,translation:[.25,0,0],scale:[-1,1,1]}],
    meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],
    buffers:[{byteLength:bin.length}],
    bufferViews:[{buffer:0,byteLength:48},{buffer:0,byteOffset:48,byteLength:12}],
    accessors:[
      {bufferView:0,componentType:5126,type:'VEC3',count:4,min:[-.25,-.5,0],max:[.25,.5,0]},
      {bufferView:1,componentType:5123,type:'SCALAR',count:6}
    ]
  }
  const json=JSON.stringify(doc),chunk=Buffer.from(json.padEnd(Math.ceil(json.length/4)*4))
  const header=(...n)=>Buffer.from(new Uint32Array(n).buffer)
  return Buffer.concat([header(0x46546c67,2,28+bin.length+chunk.length,chunk.length,0x4e4f534a),
    chunk,header(bin.length,0x004e4942),bin])
}
function geometry(position,index){
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(position,3))
  g.setIndex(new BufferAttribute(index,1))
  return g
}
function original(){
  const group=new Group(),g=geometry(positions,indices)
  for(const sign of [-1,1]){
    const part=new Mesh(g)
    part.position.x=sign*.25;part.scale.x=-sign
    group.add(part)
  }
  group.scale.setScalar(3)
  group.position.set(1,2,-3)
  return group
}

const gl=process.argv.includes('--gl')
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({hasTouch:true,viewport:{width:1250,height:774}})
  page.setDefaultTimeout(20000)
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text().slice(0,320))})
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:s=>window.exported=s}}))
  const file=new URL('../dist/moss.html'+(gl?'?gl':''),import.meta.url)
  await page.goto(file.href)
  const canvas=page.locator('canvas')
  const data=()=>canvas.evaluate(c=>({...c.dataset}))
  async function idle(after=0,site){
    await page.waitForFunction(([n,site])=>{
      const d=document.querySelector('canvas')?.dataset
      return d?.loopRunning==='false'&&+d.frames>n&&(!site||d.site===site)
    },[after,site])
    return data()
  }
  async function change(action,site){
    const prev=await data()
    await action()
    return idle(+prev.frames,site)
  }
  const click=(sel,site)=>change(()=>page.click(sel),site)
  const select=lod=>change(()=>page.selectOption('#lod',lod))
  const slider=(id,value)=>page.locator('#'+id).evaluate((el,n)=>{
    el.value=n
    for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}))
    return document.querySelector('canvas').dataset.loopRunning
  },String(value))
  async function stroke(){
    const b=await canvas.boundingBox(),x=b.x+.5*b.width,y=b.y+.5*b.height
    const before=await data()
    await page.mouse.move(x-b.width*.064,y)
    await page.mouse.down()
    await page.mouse.move(x+b.width*.064,y-12,{steps:9})
    await page.mouse.up()
    return idle(+before.frames)
  }
  async function replay(custom){
    await page.evaluate(()=>window.exported=null)
    await page.click('#copy')
    await page.waitForFunction(()=>window.exported)
    const source=await page.evaluate(()=>window.exported)
    assert.ok(source.includes('cover.field.paint'))
    const expected=await data(),camera=new PerspectiveCamera()
    const {position,index}=mossHabitat('stone')
    const bindings={createSurfaceCover,createSurfaceProxy,Matrix4,camera}
    if(custom)bindings.model=original()
    else bindings.mesh=new Mesh(geometry(position,index))
    // Execute the lab's own generated module body against fresh host data.
    const build=new Function(...Object.keys(bindings),source.replace(/^import .*$/gm,'')+'\nreturn cover')
    const cover=build(...Object.values(bindings))
    const error=Math.abs(cover.field.coverage()-Number(expected.coverage))
    assert.ok(error<.00001,'recipe drift '+error)
    assert.equal(cover.field.net.count,+expected.samples)
    cover.dispose()
  }
  const start=await idle(0,'stone')
  assert.equal(start.backend,gl?'WebGL 2':'WebGPU')
  assert.equal(start.lod,'near')
  assert.ok(+start.tufts>100&&+start.tufts<=4240&&+start.draws<=7)
  await page.waitForTimeout(180)
  assert.equal((await data()).frames,start.frames)
  const center=async()=>{
    // A submitted WebGL frame can still be waiting for presentation.
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    return page.screenshot({clip:{x:441,y:243,width:360,height:260}})
  }
  const originalImage=await center()
  const detail=await click('[data-view="detail"]')
  assert.equal(detail.updates,start.updates)
  assert.ok(+detail.tufts<+start.tufts)
  await click('[data-view="overview"]')
  const mid=await select('mid'),far=await select('far')
  assert.equal(mid.draws,'1');assert.equal(far.draws,'1')
  assert.equal(far.tufts,'0')
  assert.ok(+far.triangles<+mid.triangles&&+mid.triangles<+start.triangles)
  for(const mode of ['moisture','coverage']){
    const debug=await select(mode)
    assert.ok(+debug.triangles>=+mid.triangles)
    assert.equal(debug.coverage,start.coverage)
  }
  await select('auto')
  const cleared=await click('#clear')
  assert.equal(cleared.draws,'0')
  assert.ok(!originalImage.equals(await center()),'clearing should change the image')
  for(const [key,profile] of Object.entries(surfaceProfiles)){
    await page.click('[data-species="'+key+'"]')
    assert.equal(await page.locator('#scientific').innerText(),profile.scientificName)
  }
  await page.click('[data-species="mix"]')
  assert.ok(await page.locator('#reference').isHidden())
  await page.click('[data-species="starMoss"]')
  await slider('radius',21)
  const paint=await stroke()
  assert.ok(+paint.coverage>0&&+paint.tufts>0)
  await page.click('[data-tool="wear"]')
  const worn=await stroke()
  assert.ok(+worn.coverage<+paint.coverage)
  const undone=await click('#undo')
  assert.equal(undone.coverage,paint.coverage)
  await page.click('[data-tool="scrape"]')
  const removed=await stroke()
  assert.ok(+removed.coverage<+worn.coverage)
  await change(()=>page.keyboard.press('Control+z'))
  await change(async()=>{
    assert.equal(await slider('wetness',92),'true','A queued edit should mark the view busy immediately')
  })
  await change(()=>slider('shade',73))
  await page.click('#grow')
  await page.waitForFunction(n=>+document.querySelector('canvas').dataset.coverage>n+.0001,+paint.coverage)
  const stopped=await click('#grow')
  await page.waitForTimeout(190)
  assert.equal((await data()).frames,stopped.frames)
  await replay(false)
  const reset=await click('#reset')
  for(const key of ['coverage','tufts','triangles','lod'])assert.equal(reset[key],start[key],key+' after reset')
  assert.ok(originalImage.equals(await center()),'reset should restore the original image')
  assert.equal(await page.inputValue('#radius'),'14')
  for(const site of ['root','wall']){
    const result=await click('[data-site="'+site+'"]',site)
    assert.ok(+result.samples>2000&&+result.coverage>.14)
    assert.equal(result.updates,'1')
  }
  await page.click('[data-species="reindeerLichen"]')
  const filled=await click('#fill')
  assert.ok(+filled.draws===2&&+filled.tufts<=4240)
  const upload=buffer=>page.setInputFiles('#file',{name:'study.glb',mimeType:'model/gltf-binary',buffer})
  await upload(Buffer.from('invalid'))
  await page.locator('#status').filter({hasText:'Invalid'}).waitFor()
  assert.equal((await data()).site,'wall')
  const imported=await change(()=>upload(sample()),'custom')
  assert.ok(+imported.samples>2000)
  await click('#clear')
  await page.click('[data-species="goldenLichen"]')
  assert.ok(+(await stroke()).coverage>0)
  await replay(true)
  await click('[data-site="stone"]','stone')
  for(const [width,height] of [[928,650],[768,980],[390,844],[320,650],[844,390]]){
    await change(()=>page.setViewportSize({width,height}))
    const clipped=await page.evaluate(()=>{
      const keys=['header button','main nav','footer button','footer label']
      const bad=[...document.querySelectorAll(keys.join(','))].filter(el=>{
        const r=el.getBoundingClientRect()
        return r.left<-.5||r.top<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5
      })
      if(document.querySelector('#tools').getBoundingClientRect().right>document.querySelector('#views').getBoundingClientRect().left)bad.push(document.querySelector('#tools'))
      return bad.map(e=>e.id||e.textContent.trim())
    })
    assert.deepEqual(clipped,[],width+'px layout')
  }
  await page.setViewportSize({width:390,height:844})
  await click('[data-view="overview"]')
  const baseline=await click('#clear')
  const rect=await canvas.boundingBox(),x=rect.width/2,y=rect.y+rect.height/2
  const touch=await page.context().newCDPSession(page)
  const pinch=(type,span=0)=>touch.send('Input.dispatchTouchEvent',{
    type,touchPoints:span?[{x:x-span,y,id:1},{x:x+span,y,id:2}]:[]
  })
  await pinch('touchStart',21)
  await pinch('touchMove',53)
  await pinch('touchEnd')
  const zoomed=await idle(+baseline.frames)
  assert.equal(zoomed.coverage,'0','pinching should not plant a patch')
  await touch.detach()
  // A second camera-only frame can still be queued by the pinch.
  // Wait for a field edit before checking what the tap planted.
  assert.equal(zoomed.revision,baseline.revision)
  await page.touchscreen.tap(x,y)
  await page.waitForFunction(r=>+document.querySelector('canvas').dataset.revision>r,+zoomed.revision)
  assert.ok(+(await data()).coverage>0,'a single tap paints')
  assert.deepEqual(requests,[])
  assert.deepEqual(errors,[])
  console.log('Moss lab',start.backend,'passed · near / mid / far',start.triangles,mid.triangles,far.triangles)
}finally{await browser.close()}
