import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright'
const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
try{
  for(const gl of [false,true]){
    const page=await browser.newPage({viewport:{width:1080,height:728}})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text().slice(0,320))})
    const root=new URL('../dist/contact.html?pause&xray&dense'+(gl?'&gl':''),import.meta.url)
    await page.goto(root.href)
    const canvas=page.locator('canvas')
    await page.waitForSelector('canvas[data-backend]')
    const backend=await canvas.getAttribute('data-backend')
    assert.equal(backend,gl?'WebGL 2':'WebGPU')
    const paint=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    const select=async(mode,plant)=>{
      await page.click('[data-plant="'+plant+'"]')
      await page.selectOption('#walk',mode)
      await page.waitForFunction(([m,p])=>{
        const d=document.querySelector('canvas').dataset
        return d.mode===m&&d.plant===p
      },[mode,plant])
      await paint()
    }
    const stage=page.locator('#stage')
    for(const [mode,plant] of [['walk','maize'],['sprint','tobacco'],['jump','maize'],['roll','grass'],
      ['pass','spelt'],['slope','maize'],['fixed','tobacco']]){
      await select(mode,plant)
      const {width,height,data}=PNG.sync.read(await stage.screenshot())
      const hits=[0,0]
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=4*(width*y+x)
        if(data[i]>180&&data[i+1]<130&&data[i+2]<100)hits[Number(x>=width/2)]++
      }
      assert.ok(hits[0]>20,plant+' '+mode+' needs a visible reference hit')
      assert.equal(hits[1],0,plant+' '+mode+' penetrates the body')
    }
    root.searchParams.delete('dense')
    await page.goto(root.href)
    await page.waitForSelector('canvas[data-backend]')
    await select('leaves','tobacco')
    const {width,height,data}=PNG.sync.read(await stage.screenshot())
    let changed=0
    for(let y=0;y<height*.8;y++)for(let x=0;x<width/2;x++){
      const i=4*(width*y+x)
      if(Math.abs(data[i]-data[i+2*width])>60)changed++
    }
    assert.ok(changed>1000,'The close-up should visibly move the leaves')
    const walk=new URL(await page.getAttribute('#field','href'),page.url())
    assert.equal(walk.searchParams.get('crop'),'tobacco')
    assert.ok(walk.searchParams.has('contacts')&&walk.searchParams.has('leaves'))
    walk.searchParams.set('pause','')
    await page.goto(walk.href)
    const idle=()=>page.waitForSelector('canvas[data-backend][data-loop-running=false]')
    await idle()
    const before=await canvas.getAttribute('data-z')
    await page.keyboard.down('w')
    await page.waitForFunction(z=>document.querySelector('canvas').dataset.z!==z,before)
    await page.keyboard.up('w')
    await idle()
    assert.deepEqual(errors,[])
    console.log(backend+' passed seven body checks, leaf spacing and a field walk')
    await page.close()
  }
}finally{await browser.close()}
