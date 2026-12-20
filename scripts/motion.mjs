// Compare matched WebGPU frames without JPEG compression or resizing.
// Use --crops for the first six plots or --crops=1 through --crops=7 to pick a family.
import {chromium} from 'playwright'
import {createRequire} from 'node:module'
const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
const family=process.argv.find(s=>s.startsWith('--crops='))
const crops=family?Number(family.slice(8)):process.argv.includes('--crops')?1:0
if(family&&(!Number.isInteger(crops)||crops<1||crops>7))throw new Error('Supply a crop family from 1 to 7')
const wet=process.argv.includes('--wet')
const args=process.argv.slice(2).filter(s=>!s.startsWith('--'))
const seeds=args.length?args.map(Number):[713]
if(!seeds.every(Number.isSafeInteger)) throw new Error('Supply integer seeds')
const browser=await chromium.launch({channel:'chrome'})
const width=1080,height=620,columns=crops?6:3,stride=width/columns
function measure(frames,col){
  let count=0,spikes=0,energy=0
  for(let f=2;f<frames.length;f++){
    for(let y=264;y<456;y++)for(let x=stride*col+8;x<stride*(col+1)-8;x++){
      const i=(y*width+x)*4
      const luminance=p=>p[i]*.2126+p[i+1]*.7152+p[i+2]*.0722
      const a=luminance(frames[f-2]),b=luminance(frames[f-1]),c=luminance(frames[f])
      const reversal=Math.max(0,Math.min(b-a,b-c),Math.min(a-b,c-b))
      energy+=reversal
      if(reversal>24)spikes++
      count++
    }
  }
  return {reversal:+(energy/count).toFixed(3),spikesPerMillion:Math.round(spikes*1e6/count)}
}
try{
for(const seed of seeds){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 const url=new URL('../dist/index.html',import.meta.url)
 await page.goto(url.href+'?pause&'+(crops?'crops='+crops+'&':'grass&')+(wet?'wetness=100&':'')+'seed='+seed)
 await page.waitForSelector('canvas[data-backend=WebGPU][data-loop-running=false]')
 await page.evaluate(()=>{
   const c=document.querySelector('canvas')
   const raf=window.requestAnimationFrame.bind(window)
   let pending,now=performance.now()+100
   window.requestAnimationFrame=fn=>{pending=fn; return 1}
   window.advance=async mode=>{
     if(mode==='camera')c.dispatchEvent(new WheelEvent('wheel',{deltaY:1.6,cancelable:true}))
     if(!pending)throw Error('Missing frame')
     now+=1000/60
     const draw=pending
     pending=null
     draw(now)
     await new Promise(resolve=>raf(()=>raf(resolve)))
   }
 })
 for(const mode of ['camera','wind']){
   if(mode==='wind')await page.evaluate(()=>document.querySelector('#pause').click())
   const frames=[]
   for(let i=0;i<16;i++){
     await page.evaluate(mode=>window.advance(mode),mode)
     frames.push(PNG.sync.read(await page.screenshot()).data)
   }
   if(frames[0].equals(frames.at(-1)))throw Error('No motion')
   console.log(crops?`crops ${6*crops-5}-${6*crops}`:'grass',wet?'wet':'dry',seed,mode,JSON.stringify(Array.from({length:columns},(_,col)=>measure(frames,col))))
 }
 await page.close()
}
}finally{await browser.close()}
