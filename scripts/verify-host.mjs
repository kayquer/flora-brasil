import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createRequire} from 'node:module'
const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
const capture=process.env.WEEDSJS_CAPTURE==='1'
const browser=await chromium.launch({channel:'chrome'})
const gl=process.argv.includes('--gl')
try {
  const page=await browser.newPage({viewport:{width:1080,height:620},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text())})
  await page.goto(new URL('../dist/example.html?pause&'+(gl?'gl':'bench'),import.meta.url).href)
  const canvas=page.locator('canvas[data-backend]')
  await canvas.waitFor({timeout:15000})
  const backend=await canvas.getAttribute('data-backend')
  assert.equal(backend,gl?'WebGL 2':'WebGPU')
  async function shot(name){
    await page.mouse.move(0,0)
    await page.waitForSelector('canvas[data-loop-running=false]')
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    const data=await page.screenshot(capture?{path:'test-results/'+(gl?'gl-':'')+name+'.png'}:{})
    return PNG.sync.read(data).data
  }
  async function turn(value){
    await page.locator('#sun').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},value)
  }
  // Directly compare the grass below the blocks, excluding the sky and UI.
  function difference(on,off){
    let delta=0, xsum=0, affected=0
    for(let y=356;y<538;y++)for(let x=0;x<1080;x++){
      const i=(y*1080+x)*4
      const change=off[i+1]-on[i+1]
      if(change>12){delta+=change;xsum+=change*x;affected++}
    }
    assert.ok(affected>1500,'The shadow must darken a visible area of the field')
    return {pixels:affected,center:Math.round(xsum/delta)}
  }
  const left=await shot('study')
  await page.click('#shadow')
  const a=difference(left,await shot('unshadowed'))
  await turn(28)
  const right=await shot('right-off')
  await page.click('#shadow')
  const b=difference(await shot('right'),right)
  console.log(backend,{a,b})
  assert.ok(a.center-b.center>60,'Moving the light must move the cast shadow')
  await turn(-24)
  const restored=await shot('restored')
  assert.ok(left.equals(restored),'The paused scene should be deterministic')
  if(!gl){
    const gpu=await page.evaluate(async()=>{
      const a=await navigator.gpu?.requestAdapter()
      if(!a)return null
      const {vendor,architecture,isFallbackAdapter}=a.info
      return {vendor,architecture,isFallbackAdapter,queries:a.features.has('timestamp-query')}
    })
    console.log(gpu)
    if(await canvas.getAttribute('data-samples')){
      await page.click('#pause')
      const result=await canvas.evaluate(async el=>{
        const values=[]
        let n=+el.dataset.samples
        const start=performance.now()
        while(values.length<65 && performance.now()-start<15000){
          await new Promise(resolve=>requestAnimationFrame(resolve))
          if(+el.dataset.samples!==n){
            n=+el.dataset.samples
            values.push(+el.dataset.gpuMs)
          }
        }
        const sorted=values.slice(15).sort((a,b)=>a-b)
        return {samples:sorted.length,p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)]}
      })
      console.log('GPU ms, whole host frame, cached shadow',result)
      await page.click('#pause')
    }
  }
  const choices=await page.locator('#plant option').evaluateAll(options=>options.map(o=>o.value))
  assert.equal(choices.length,60)
  assert.equal(new Set(choices).size,choices.length)
  for(const name of ['painterly','lawn','maize','wheat','barley','rapeseed','sunflower','vineyard',
    'potato','beet','oats','rye','flax','buckwheat',
    'spelt','pea','phacelia','hops','woad','medieval','palatinate',
    'wildflowers','hayfield','dry','floodplain','reeds','thicket','tracks','garden']){
    await page.selectOption('#plant',name)
    const on=await shot('study-'+name)
    await page.click('#shadow')
    const off=await shot('off-'+name)
    const west=difference(on,off)
    await turn(28)
    const lit=await shot('east-off-'+name)
    await page.click('#shadow')
    const east=difference(await shot('east-'+name),lit)
    assert.ok(west.center-east.center>45,name+' should track the light')
    await turn(-24)
    assert.ok(on.equals(await shot('repeat-'+name)),name+' should match after the light returns')
    console.log(backend,name,west,east)
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}
