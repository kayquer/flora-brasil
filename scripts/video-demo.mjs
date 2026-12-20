// Grava um passeio curto pelo laboratório e gera GIFs para o README e o itch.
// uso: node scripts/video-demo.mjs   (precisa do ffmpeg no PATH)
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {execFileSync} from 'node:child_process'
import {mkdir,readdir,rm,rename} from 'node:fs/promises'
const W=1280,H=720,PASTA='test-results/video'
await rm(PASTA,{recursive:true,force:true});await mkdir(PASTA,{recursive:true})
const server=await createServer({root:'lab',logLevel:'error',server:{port:0,hmr:false,watch:null}})
await server.listen()
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-webgpu']})
const prep=await browser.newPage({viewport:{width:W,height:H}})
// Primeiro aquece o cache do Vite numa página sem gravação.
await prep.goto(base+'brasil.html?vista=paisagem&paisagem=cerradoTipico')
await prep.waitForFunction(()=>document.body.dataset.pronto==='1',null,{timeout:180000})
await prep.close()
const ctx=await browser.newContext({viewport:{width:W,height:H},recordVideo:{dir:PASTA,size:{width:W,height:H}}})
const page=await ctx.newPage()
page.on('pageerror',e=>console.log('ERRO',e.message))
const pronto=()=>page.waitForFunction(()=>document.body.dataset.pronto==='1',null,{timeout:180000})
const novo=()=>page.evaluate(()=>{delete document.body.dataset.pronto})
const marca=async nome=>console.log(nome,((Date.now()-t0)/1000).toFixed(2))
const desliza=async(id,de,ate,ms)=>{
  const passos=Math.round(ms/40)
  for(let i=0;i<=passos;i++){
    await page.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input'))},[id,de+(ate-de)*i/passos])
    await page.waitForTimeout(40)
  }
}
const t0=Date.now()
await page.goto(base+'brasil.html?vista=paisagem&paisagem=cerradoTipico&hora=6.2')
await pronto();await page.waitForTimeout(800)
await marca('hora')
await desliza('hora',6.2,18.6,4200)
await desliza('hora',18.6,10,1200)
await marca('seca')
await desliza('seca',0,.96,3600)
await page.waitForTimeout(600)
await desliza('seca',.96,0,800)
await marca('chuva')
await page.click('#chuva button[data-v="3"]');await page.waitForTimeout(2600)
await page.click('#chuva button[data-v="0"]')
await marca('explorar')
await novo();await page.evaluate(()=>{document.querySelector('#links a')})
await page.goto(base+'brasil.html?vista=paisagem&paisagem=terraFirme&hora=9')
await pronto();await page.waitForTimeout(700)
await marca('anda')
await page.keyboard.press('e');await page.waitForTimeout(300)
await page.keyboard.down('KeyW');await page.waitForTimeout(3200);await page.keyboard.up('KeyW')
await page.keyboard.press('Escape');await page.evaluate(()=>document.exitPointerLock?.())
await marca('lowpoly')
await page.goto(base+'brasil.html?vista=paisagem&paisagem=cafezalSombreado&hora=15&modo=lowpoly')
await pronto();await page.waitForTimeout(400)
await marca('lowpoly-pronto')
// Giro lento arrastando a cena.
await page.mouse.move(500,400);await page.mouse.down()
for(let i=0;i<70;i++){await page.mouse.move(500-i*5,400+Math.sin(i/12)*6);await page.waitForTimeout(40)}
await page.mouse.up();await page.waitForTimeout(300)
await marca('fim')
await ctx.close();await browser.close();await server.close()
const [webm]=(await readdir(PASTA)).filter(f=>f.endsWith('.webm'))
await rename(PASTA+'/'+webm,PASTA+'/bruto.webm')
console.log('ok')
