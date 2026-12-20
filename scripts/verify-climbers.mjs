import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createWallPlant,plantTaxa} from 'flora-brasil'

const browser=await chromium.launch({channel:'chrome'})
try{
  for(const gl of [false,true]){
    const page=await browser.newPage({viewport:{width:1250,height:774}})
    const errors=[]
    page.setDefaultTimeout(30000)
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text().slice(0,320))})
    // Never touch the system clipboard during the export round trip.
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:s=>window.exported=s}}))
    const url=new URL('../dist/climbers.html?pause'+(gl?'&gl':''),import.meta.url)
    await page.goto(url.href)
    const canvas=page.locator('canvas')
    const data=()=>canvas.evaluate(c=>({...c.dataset}))
    async function idle(after=0){
      await page.waitForFunction(t=>{
        const d=document.querySelector('canvas')?.dataset
        return d?.loopRunning==='false'&&Number(d.frames)>t
      },after)
      return data()
    }
    const slider=async(key,value)=>page.locator('#'+key).evaluate((el,n)=>{
      el.value=n
      for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}))
    },String(value))
    const start=await idle()
    assert.equal(start.backend,gl?'WebGL 2':'WebGPU')
    assert.ok(+start.leaves>240)
    await page.waitForTimeout(140)
    assert.equal((await data()).frames,start.frames)
    for(const [site,species,view] of [['wall','ivy','back'],['corner','virginiaCreeper','detail'],
      ['window','bostonIvy','top'],['window','houseVine','overview'],['pole','honeysuckle','detail'],['wall','clematis','top']]){
      await page.selectOption('#species',species)
      await page.click('[data-site="'+site+'"]')
      const previous=await data()
      await page.click('[data-view="'+view+'"]')
      const d=await idle(+previous.frames)
      assert.equal(d.site,site);assert.equal(d.species,species)
      assert.equal(await page.locator('#latin').textContent(),plantTaxa[species].scientificName)
      assert.ok(+d.triangles>60)
      assert.ok((await canvas.screenshot()).length>12000)
      await page.click('#copy')
      const js=await page.evaluate(()=>window.exported)
      const block=js.slice(js.indexOf('createWallPlant(')+16,js.indexOf(')\nscene.add'))
      const opts=Function('return ('+block+')')()
      const replica=createWallPlant(opts)
      assert.equal(replica.outline.leaves,+d.leaves)
      replica.dispose()
    }
    const dense=await data()
    await slider('density',43)
    await page.waitForFunction(n=>Number(document.querySelector('canvas').dataset.leaves)<n,+dense.leaves)
    await slider('spread',53)
    const edited=await data()
    await slider('growth',0)
    assert.equal((await idle(+edited.frames)).lod,'hidden')
    await page.click('#replay')
    await page.waitForFunction(()=>Number(document.querySelector('#growth').value)>2)
    await page.click('#replay')
    const frozen=await idle()
    assert.equal(frozen.rebuilds,edited.rebuilds)
    await slider('growth',100)
    for(const season of ['winter','spring','summer','autumn'])await page.selectOption('#season',season)
    assert.equal((await data()).rebuilds,frozen.rebuilds)
    await page.click('#wind')
    await page.waitForFunction(()=>document.querySelector('canvas').dataset.loopRunning==='true')
    await page.click('#wind')
    await idle()
    for(const [width,height] of [[393,852],[360,720],[844,390],[920,712],[1250,774]]){
      const before=await data()
      await page.setViewportSize({width,height})
      await idle(+before.frames)
      const clipped=await page.evaluate(()=>[...document.querySelectorAll('header button,footer label,#copy,#views,canvas')].filter(el=>{
        const rect=el.getBoundingClientRect()
        return rect.left<-.5||rect.right>innerWidth+.5||rect.bottom>innerHeight+.5
      }).map(el=>el.id||el.textContent))
      assert.deepEqual(clipped,[],width+'px wide')
    }
    assert.deepEqual(errors,[])
    console.log(start.backend+' passed six climbers, four supports, copy, growth, idle and responsive checks')
    await page.close()
  }
}finally{await browser.close()}
