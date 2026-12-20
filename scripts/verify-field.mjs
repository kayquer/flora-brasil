import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createRequire} from 'node:module'
const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
const gl=process.argv.includes('--gl')
const capture=process.env.WEEDSJS_CAPTURE==='1'
const browser=await chromium.launch({channel:'chrome'})
const width=1160,height=660
const root=new URL('../dist/index.html',import.meta.url)
try{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text().slice(0,510))})
  const idle=()=>page.waitForSelector('canvas[data-backend][data-loop-running=false]',{timeout:18000})
  const canvas=page.locator('canvas')
  const state=async()=>{await idle();return canvas.evaluate(el=>({...el.dataset}))}
  const shot=async name=>{
    await page.mouse.move(0,0)
    await idle()
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    const png=await page.screenshot(capture&&name?{path:'test-results/'+(gl?'gl-':'')+name+'.png'}:{})
    return PNG.sync.read(png).data
  }
  async function set(id,value){
    await page.locator('#'+id).evaluate((el,n)=>{
      el.value=n
      el.dispatchEvent(new Event('input'))
      el.dispatchEvent(new Event('change'))
    },value)
    await idle()
  }
  function change(before,after,n=6,top=285,bottom=478){
    const results=[]
    for(let i=0;i<n;i++){
      let total=0,count=0
      for(let y=top;y<bottom;y++)for(let x=Math.round(width*i/n)+6;x<Math.round(width*(i+1)/n)-6;x++){
        const p=4*(width*y+x)
        total+=Math.abs(before[p]-after[p])+Math.abs(before[p+1]-after[p+1])+Math.abs(before[p+2]-after[p+2])
        count+=3
      }
      results.push(+(total/count).toFixed(2))
    }
    return results
  }
  await page.goto(root.href+'?pause'+(gl?'&gl':''))
  const start=await state()
  assert.equal(start.backend,gl?'WebGL 2':'WebGPU')
  assert.match(start.engine,/r187/)
  assert.equal(start.collection,'crops')
  assert.equal(start.solo,'-1')
  assert.ok(+start.tris<3800000&&+start.calls<125)
  console.log(start.backend,'first crop set',start.tris,'triangles in',start.calls,'calls')
  const base=await shot('field')
  await page.click('#tune')
  await page.click('[data-tab=surface]')
  assert.equal(await page.inputValue('#maturity'),'60')
  await page.click('#close')
  for(const [name,value,defaultValue] of [['wetness',100,0],['drought',100,0],['maturity',5,60],['maturity',99,60]]){
    await set(name,value)
    const result=change(base,await shot('field-'+name+value))
    console.log(name,value,result)
    // At early veraison only the grapes (a small part of the last panel)
    // change. Inspect the berries separately at detail distance below.
    assert.ok(result.every((v,i)=>v>(name==='maturity'&&i===5?.20:2)),name+' must affect every crop')
    await set(name,defaultValue)
    assert.deepEqual(change(base,await shot()),Array(6).fill(0))
  }
  assert.equal((await state()).rebuilds,start.rebuilds)
  for(const mode of ['surface','normals','wind']){
    await page.selectOption('#map',mode,{force:true})
    assert.equal(await page.getAttribute('#debug','aria-pressed'),'true')
    assert.ok(change(base,await shot('field-'+mode)).every(v=>v>15))
    await page.click('#debug')
    assert.equal(await page.inputValue('#map'),'')
  }
  for(const [i,name] of ['maize','wheat','barley','rapeseed','sunflower','vineyard'].entries()){
    const btn=page.locator('#labels button').nth(i)
    await btn.click()
    assert.equal((await state()).solo,String(i))
    assert.ok(+(await state()).tris<1600000)
    await shot('solo-'+name)
    await btn.click()
    assert.deepEqual(change(base,await shot()),Array(6).fill(0))
  }
  // A real headland stalk with an unfurling husk. The macro shot uses
  // the existing field and returns to the exact comparison framing.
  await page.click('[data-view=cob]')
  const green=await shot('ear-closed')
  const near=await state()
  assert.equal(near.solo,'0')
  await set('cobSlider',96)
  const ripe=await shot('ear-open')
  assert.equal(await page.inputValue('#maturity'),'96')
  assert.ok(+(await state()).tris>+near.tris)
  assert.ok(change(green,ripe).every(n=>n>8))
  await set('maturity',60)
  assert.equal(await page.inputValue('#cobSlider'),'60')
  assert.deepEqual(change(green,await shot()),Array(6).fill(0))
  assert.equal((await state()).rebuilds,start.rebuilds)
  await page.locator('#labels button').first().click()
  assert.equal((await state()).solo,'-1')
  assert.deepEqual(change(base,await shot()),Array(6).fill(0))
  await set('growth',0)
  // Trellis, old wood and low aisle cover remain visible in dormancy.
  const dormant=+(await state()).tris
  assert.ok(dormant>0&&dormant<.35*start.tris)
  await set('growth',32)
  const emerging=change(base,await shot('young-field'))
  console.log('Growth vs mature',emerging)
  assert.ok(emerging.every(v=>v>6))
  await set('growth',100)
  assert.deepEqual(change(base,await shot()),Array(6).fill(0))
  for(const [id,value] of [['row',140],['variation',45],['jitter',0],['density',75]])await set(id,value)
  assert.equal(+(await state()).rebuilds,+start.rebuilds+4)
  const replanted=change(base,await shot('rows'))
  console.log('Changed placement',replanted)
  assert.ok(replanted.every(v=>v>8))
  await page.click('#tune')
  await page.click('#resetTune')
  await page.click('#close')
  assert.deepEqual(change(base,await shot()),Array(6).fill(0))
  await page.selectOption('#quality','0')
  const eco=await state()
  console.log('Eco',eco.tris,'dormant',dormant)
  assert.ok(+eco.tris<.8*start.tris)
  await page.selectOption('#quality','1')
  await page.locator('#labels button').last().click()
  assert.equal(await page.inputValue('#maturity'),'88')
  await page.click('[data-view=near]')
  const ripeGrapes=await shot('ripe-grapes')
  await set('maturity',14)
  const greenGrapes=await shot('green-grapes')
  const berryChange=change(ripeGrapes,greenGrapes,1)[0]
  console.log('Ripening grapes, RGB change',berryChange)
  assert.ok(berryChange>5)
  await page.click('#tune')
  await page.click('#resetTune')
  await page.click('#close')
  assert.equal(await page.inputValue('#maturity'),'88')
  await set('growth',10)
  let previous
  for(const form of ['arch','y','lyre']){
    await page.selectOption('#training',form)
    await page.click('[data-view=training]')
    const skeleton=await shot('training-'+form)
    assert.equal((await state()).training,form)
    if(previous)assert.ok(change(skeleton,previous,1)[0]>10)
    if(form==='y'){
      const bay=()=>page.textContent('#vineBay')
      assert.equal(await bay(),'1.40 m between vines · 3 vines per 4.20 m bay. 2.50 m posts, 1.80 m above ground.')
      await set('wear',0)
      assert.equal(await page.inputValue('#wear'),'0')
      await set('wear',78)
      await set('density',140)
      assert.match(await bay(),/^1\.00 m between vines · 4 vines per 4\.00 m bay/)
      assert.ok(change(skeleton,await shot('training-y-dense'),1)[0]>5)
      await set('density',100)
      assert.deepEqual(change(skeleton,await shot(),1),[0])
    }
    previous=skeleton
    await page.click('[data-view=head]')
    const stock=await shot('head-'+form)
    assert.ok(change(stock,skeleton,1)[0]>10)
    await set('growth',100)
    // The permanent head stays below the fruit. Check the canopy above
    // it so a change in the aisle grass cannot masquerade as new grapes.
    const foliage=await shot('stock-'+form)
    const canopy=change(stock,foliage,1,65,283)[0]
    assert.ok(canopy>8,form+' canopy should grow above its woody head, delta '+canopy)
    await set('growth',10)
    assert.deepEqual(change(stock,await shot(),1),[0])
  }
  await set('growth',100)
  await page.selectOption('#training','arch')
  await page.locator('#labels button').last().click()
  assert.equal(await page.isVisible('[data-view=head]'),false)
  assert.deepEqual(change(base,await shot()),Array(6).fill(0))
  await page.click('[data-set=grass]')
  const grass=await shot('grasses')
  assert.equal(await page.inputValue('#maturity'),'50')
  await set('wetness',82)
  assert.ok(change(grass,await shot(),3).every(v=>v>1))
  await page.click('[data-set=crops]')
  assert.equal(await page.inputValue('#wetness'),'82')
  assert.equal(await page.inputValue('#maturity'),'60')
  await set('wetness',0)
  assert.deepEqual(change(base,await shot()),Array(6).fill(0))
  await page.click('[data-set=margin]')
  const strip=await shot('verge')
  const border=await state()
  assert.equal(border.collection,'margin')
  assert.ok(+border.tris<1400000)
  assert.equal(await page.inputValue('#maturity'),'50')
  assert.equal(await page.isVisible('#labels'),false)
  await page.click('#habitat')
  assert.equal(await page.isVisible('#band'),true)
  assert.equal(await page.textContent('#bandVal'),'2.80 m')
  await page.click('#close')
  const redPixels=frame=>{
    let n=0
    for(let i=width*224*4;i<width*572*4;i+=4){
      if(frame[i]>103&&frame[i+1]<frame[i]*.42&&frame[i+2]<frame[i]*.42)n++
    }
    return n
  }
  const red=redPixels(strip)
  assert.ok(red>1200,'Poppies should be visible')
  for(const [id,value,initial] of [['moisture',100,43],['disturbance',0,56],['band',.65,2.8],['density',35,100],['maturity',100,50]]){
    await set(id,value)
    const result=await shot('verge-'+id)
    const pixels=redPixels(result)
    const delta=change(strip,result,1)[0]
    console.log(id,red,'to',pixels,'poppy pixels, RGB change',delta)
    assert.ok(delta>.9,id+' should change the strip')
    assert.ok(pixels<red*.88,id+' should reduce visible poppy cover')
    await set(id,initial)
    assert.deepEqual(change(strip,await shot()),Array(6).fill(0))
  }
  assert.equal(+(await state()).rebuilds,+border.rebuilds+8)
  let before=strip
  for(const biome of ['meadow','dry','floodplain','reeds','thicket','tracks','garden','margin']){
    await page.click('[data-biome='+biome+']')
    assert.equal((await state()).biome,biome)
    const plot=await shot('biome-'+biome)
    assert.ok(change(before,plot,1)[0]>5,biome+' should have a distinct appearance')
    assert.ok(+(await state()).tris<1600000)
    if(biome==='thicket'||biome==='garden'){
      await page.click('#habitat')
      assert.equal(await page.isVisible('#layout'),true)
      await page.selectOption('#layout','edge')
      await page.click('#close')
      assert.ok(change(plot,await shot(biome+'-edge'),1)[0]>4)
      await page.click('#habitat')
      await page.selectOption('#layout','patches')
      await page.click('#close')
      assert.deepEqual(change(plot,await shot(),1),[0])
      await page.click('[data-view=near]')
      assert.ok(change(plot,await shot(biome+'-close'),1)[0]>10)
      await page.click('[data-view=design]')
      assert.deepEqual(change(plot,await shot(),1),[0])
    }else if(biome==='tracks'){
      const wear=await page.inputValue('#disturbance')
      await set('disturbance',0)
      assert.ok(change(plot,await shot('tracks-unworn'),1)[0]>.4)
      await set('disturbance',wear)
      assert.deepEqual(change(plot,await shot(),1),[0])
    }else if(biome==='margin')assert.deepEqual(change(strip,plot,1),[0])
    before=plot
  }
  await page.click('#tune')
  await page.click('[data-tab=surface]')
  await set('wetness',72)
  const [study]=await Promise.all([page.waitForEvent('popup'),page.click('#study')])
  await study.waitForSelector('canvas[data-backend]',{timeout:18000})
  assert.match(study.url(),/example\.html/)
  assert.equal(await study.inputValue('#plant'),'wildflowers')
  assert.equal(await study.inputValue('#wetness'),'72')
  assert.equal(await study.getAttribute('canvas','data-backend'),start.backend)
  await study.close()
  await page.bringToFront()
  await set('wetness',0)
  await page.click('#close')
  await page.click('[data-set=crops]')
  // Explicit maturity follows the user between collections.
  assert.equal(await page.inputValue('#maturity'),'50')
  await set('maturity',60)
  assert.deepEqual(change(base,await shot()),Array(6).fill(0))
  // Reuse the same browser, camera and viewport to check the second set.
  await page.selectOption('#cropPage','2')
  const second=await shot('more-crops')
  assert.equal((await state()).cropPage,'2')
  assert.equal(await page.isVisible('[data-view=cob]'),false)
  assert.deepEqual(await page.locator('#labels button').allTextContents(),
    ['Potatoes','Sugar beet','Oats','Rye','Flax','Buckwheat'])
  assert.ok(change(base,second).every(v=>v>8))
  const extra=await state()
  console.log('Second crop set',extra.tris,'triangles in',extra.calls,'calls')
  assert.ok(+extra.tris<3000000&&+extra.calls<110)
  await set('maturity',100)
  assert.ok(change(second,await shot()).every(d=>d>1.5))
  assert.equal((await state()).rebuilds,extra.rebuilds)
  await set('maturity',60)
  await page.locator('#labels button').last().click()
  assert.equal((await state()).solo,'5')
  assert.equal(await page.isVisible('#training'),false)
  await page.click('#labels .active button')
  assert.deepEqual(change(second,await shot()),Array(6).fill(0))
  for(const set of [3,4,5,6,7]){
    await page.selectOption('#cropPage',String(set))
    const detail=await state()
    assert.equal(+detail.cropPage,set)
    assert.ok(+detail.tris<3200000&&+detail.calls<125,'cost of set '+set)
    const labels=await page.locator('#labels button').allTextContents()
    assert.equal(new Set(labels).size,6)
    assert.ok(labels.every(Boolean))
  }
  await page.selectOption('#cropPage','1')
  assert.deepEqual(change(base,await shot()),Array(6).fill(0))
  await page.locator('#labels button').last().click()
  await page.selectOption('#training','y')
  await page.selectOption('#light','noon')
  await page.click('[data-view=far]')
  const lit=await shot('vineyard-daylight')
  await set('wind',.51)
  assert.ok(+(await state()).tris<700000,'idle shadow map is reused')
  await set('wind',.65)
  await page.selectOption('#alleys','grass',{force:true})
  const greenRows=await shot()
  assert.ok(change(lit,greenRows,1)[0]>2)
  await page.selectOption('#alleys','alternate',{force:true})
  assert.deepEqual(change(lit,await shot(),1),[0])
  await page.selectOption('#light','sunset')
  await page.click('[data-view=design]')
  await page.click('#labels .active button')
  await idle()
  await set('wind',0)
  await page.click('#pause')
  await idle()
  const frozen=(await state()).time
  await page.waitForTimeout(140)
  assert.equal((await state()).time,frozen)
  await page.click('#tune')
  await page.click('[data-tab=growth]')
  await page.click('#playGrowth')
  await page.waitForFunction(()=>Number(document.querySelector('#growth').value)>3&&Number(document.querySelector('#growth').value)<99)
  await page.click('#pause')
  await idle()
  const held=await page.inputValue('#growth')
  await page.waitForTimeout(150)
  assert.equal(await page.inputValue('#growth'),held)
  await page.click('#playGrowth')
  await page.click('#close')
  await set('growth',100)
  for(const [w,h,setName,plot] of [
    [390,844,'crops'],[320,640,'crops'],[850,420,'crops'],
    [320,680,'crops','vine'],[896,448,'crops','vine'],[1081,720,'crops','vine'],
    [390,844,'crops','sun'],[320,680,'margin'],[796,424,'margin'],[836,468,'margin'],[1031,640,'margin']
  ]){
    await page.click('[data-set='+setName+']')
    await page.setViewportSize({width:w,height:h})
    await page.waitForFunction(w=>document.querySelector('canvas').width===w,w)
    if(plot){
      const labels=page.locator('#labels button')
      await labels.nth(plot==='vine'?5:4).click()
      await page.click(plot==='vine'?'[data-view=head]':'[data-view=near]')
    }
    await shot('layout-'+(plot||setName)+'-'+w)
    const overlap=await page.evaluate(()=>{
      const boxes=[...document.querySelectorAll('header button,header strong,#cropPage,footer select,footer button,footer label,#labels button,#training,#biomes button,#biomes select')]
        .map(el=>el.getBoundingClientRect()).filter(r=>r.width>0)
      return boxes.some((r,i)=>r.x<0||r.right>innerWidth+.01||r.y<0||r.bottom>innerHeight+.01||
        boxes.some((b,j)=>j>i&&b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top))
    })
    assert.equal(overlap,false,'Overlapping '+(plot||setName)+' controls at '+w+'px')
    if(plot){
      await page.click('#labels .active button')
      await page.click('[data-view=design]')
      await idle()
    }
  }
  await page.setViewportSize({width,height})
  await page.click('[data-set=margin]')
  for(const name of ['palatinate','medieval','albLentils','coverCrop','cloverLey','aftermath','fallow']){
    await page.selectOption('#farmSelect',name)
    const d=await state()
    assert.equal(d.biome,name)
    assert.ok(+d.tris<1900000&&+d.calls<100,name+' budget')
  }
  assert.deepEqual(errors,[])
  console.log('Forty-two plots, trained vines, biomes, margins, surface response, view switching, still air and mobile layout passed')
}finally{await browser.close()}
