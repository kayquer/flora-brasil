// Capturas do laboratório da flora brasileira, para revisão visual.
// Uso: node scripts/fotos-brasil.mjs [--grupo caatinga] [--modo lowpoly|realista|ambos]
//      [--vista especie|vitrine|bioma] [--saida test-results/brasil] [--gl]
// Sobe um servidor Vite do lab e salva um PNG por espécie (ou bioma).
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir} from 'node:fs/promises'
import {brasilBiomas,brasilCommunities,brasilModules} from '../src/brasil/index.js'

const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d}
const grupo=arg('grupo',null),vista=arg('vista','especie'),saida=arg('saida','test-results/brasil')
const modos=arg('modo','ambos')==='ambos'?['realista','lowpoly']:[arg('modo')]
const extra=process.argv.includes('--gl')?'&gl':''
const largura=+arg('largura',960),altura=+arg('altura',640)

await mkdir(saida,{recursive:true})
// Sem HMR nem watcher: um arquivo salvo no meio da rodada não interrompe a captura.
const server=await createServer({root:'lab',logLevel:'error',server:{port:0,hmr:false,watch:null}})
await server.listen()
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-webgpu']})
const page=await browser.newPage({viewport:{width:largura,height:altura}})
const erros=[]
page.on('pageerror',e=>erros.push(e.message))
page.on('console',m=>{if(m.type()==='error')erros.push(m.text())})

const alvos=[]
if(vista==='bioma'){
  const ids=grupo?Object.keys(brasilModules[grupo].communities):Object.keys(brasilCommunities)
  for(const b of ids)alvos.push({nome:b,url:'vista=bioma&bioma='+b})
}else if(vista==='vitrine'){
  for(const [g,ids] of Object.entries(brasilBiomas))if(ids.length&&(!grupo||g===grupo))alvos.push({nome:'vitrine-'+g,url:'vista=vitrine&especie='+ids[0]})
}else{
  for(const [g,ids] of Object.entries(brasilBiomas))if(!grupo||g===grupo)for(const id of ids)alvos.push({nome:id,url:'vista=especie&especie='+id})
}

for(const modo of modos)for(const a of alvos){
  const url=base+'brasil.html?modo='+modo+'&vento=0&'+a.url+extra
  let ok=false
  for(let tentativa=0;tentativa<3&&!ok;tentativa++){
    try{
      await page.goto(url)
      await page.waitForSelector('body[data-pronto="1"]',{timeout:60000})
      ok=true
    }catch(e){console.log('nova tentativa: '+a.nome+' ('+e.message.split('\n')[0]+')')}
  }
  if(!ok)continue
  await page.waitForTimeout(400)
  const file=`${saida}/${a.nome}-${modo}.png`
  await page.screenshot({path:file})
  console.log(file)
}
if(erros.length)console.log('ERROS NA PÁGINA:\n'+[...new Set(erros)].join('\n'))
await browser.close()
await server.close()
