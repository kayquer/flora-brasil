// Screenshots sem interface para a página do itch. uso: node scripts/telas-itch.mjs
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({root:'lab',logLevel:'error',server:{port:0,hmr:false,watch:null}})
await server.listen()
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-webgpu']})
const page=await browser.newPage({viewport:{width:1920,height:1080}})
page.on('pageerror',e=>console.log('ERRO',e.message))
const telas=[
  ['01-cerrado-entardecer','vista=paisagem&paisagem=cerradoTipico&hora=17.6'],
  ['02-cerrado-seca-ipes','vista=paisagem&paisagem=cerradoTipico&hora=10.5&seca=0.92'],
  ['03-araucarias-chuva','vista=paisagem&paisagem=mataDeAraucaria&hora=11&chuva=2'],
  ['04-cafezal-sombreado','vista=paisagem&paisagem=cafezalSombreado&hora=9.5'],
  ['05-caatinga-seca','vista=paisagem&paisagem=caatingaArborea&hora=15&seca=0.95'],
  ['06-pomar-low-poly','vista=paisagem&paisagem=laranjal&hora=15&modo=lowpoly'],
  ['07-butiazal-entardecer','vista=paisagem&paisagem=butiazal&hora=17.3'],
  ['08-colecao-cerrado-low-poly','vista=colecao&grupo=cerrado&modo=lowpoly&hora=11'],
]
for(const [nome,q] of telas){
  await page.goto(base+'brasil.html?'+q)
  await page.addStyleTag({content:'header,aside,footer,#dica,#carga{display:none!important}'})
  await page.waitForFunction(()=>document.body.dataset.pronto==='1',null,{timeout:180000})
  await page.waitForTimeout(1800)
  await page.screenshot({path:`arte/itch/telas/${nome}.png`})
  console.log(nome)
}
await browser.close();await server.close()
