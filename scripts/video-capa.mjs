// Grava tomadas limpas (sem interface) para a capa animada do itch.
// uso: node scripts/video-capa.mjs
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir,readdir,rm,rename} from 'node:fs/promises'
const W=1260,H=1000,PASTA='test-results/video-capa'
await rm(PASTA,{recursive:true,force:true});await mkdir(PASTA,{recursive:true})
const server=await createServer({root:'lab',logLevel:'error',server:{port:0,hmr:false,watch:null}})
await server.listen()
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-webgpu']})
const ctx=await browser.newContext({viewport:{width:W,height:H},recordVideo:{dir:PASTA,size:{width:W,height:H}}})
const page=await ctx.newPage()
page.on('pageerror',e=>console.log('ERRO',e.message))
const t0=Date.now(),marca=n=>console.log(n,((Date.now()-t0)/1000).toFixed(2))
const limpa=()=>page.addStyleTag({content:'header,aside,footer,#dica,#carga,#mira,#guiaExplorar{display:none!important}'})
const pronto=()=>page.waitForFunction(()=>document.body.dataset.pronto==='1',null,{timeout:180000})
const gira=async(n,dx=4)=>{await page.mouse.move(700,500);await page.mouse.down()
  for(let i=0;i<n;i++){await page.mouse.move(700-i*dx,500);await page.waitForTimeout(40)}
  await page.mouse.up()}
const desliza=async(id,de,ate,ms)=>{const p=Math.round(ms/40)
  for(let i=0;i<=p;i++){await page.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input'))},[id,de+(ate-de)*i/p]);await page.waitForTimeout(40)}}
for(const [url,acao] of [
  ['paisagem=cerradoTipico&hora=16.4',async()=>{await desliza('hora',16.4,18.4,3000)}],
  ['paisagem=cerradoTipico&hora=10.5&vento=0.8',async()=>{await desliza('seca',0,.95,3600)}],
  ['paisagem=laranjal&hora=15&modo=lowpoly',async()=>{await gira(45,1.5)}],
]){
  await page.goto(base+'brasil.html?vista=paisagem&'+url)
  await limpa();await pronto();await page.waitForTimeout(1500)
  marca('ini '+url.split('&')[0]);await acao();marca('fim')
}
await ctx.close();await browser.close();await server.close()
const [webm]=(await readdir(PASTA)).filter(f=>f.endsWith('.webm'))
await rename(PASTA+'/'+webm,PASTA+'/bruto.webm')
console.log('ok')
