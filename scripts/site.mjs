// Páginas estáticas do site (SEO e GEO): o laboratório é WebGPU e monta o
// texto por JavaScript, que buscadores e assistentes de IA não leem bem.
// Estas páginas trazem o mesmo conteúdo em HTML puro, geradas dos dados da
// biblioteca: sobre, catálogo de espécies, catálogo de paisagens, llms.txt,
// llms-full.txt, robots.txt e sitemap.xml.
// Uso: chamado por scripts/build.mjs depois do laboratório.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {brasilProfiles,brasilTaxa,brasilBiomas,brasilCommunities,paisagens,paisagensPorGrupo,tiposPaisagem} from '../src/brasil/index.js'

export const SITE='https://kayquer.github.io/flora-brasil/'
export const REPO='https://github.com/kayquer/flora-brasil'
export const ITCH='https://kkyqr.itch.io/flora-brasil'
const AUTOR={'@type':'Person',name:'Kayque Rotondo',url:'https://github.com/kayquer'}
const MOTOR={'@type':'SoftwareSourceCode',name:'WeedsJS',codeRepository:'https://github.com/maxliebscher/WeedsJS',license:'https://opensource.org/licenses/MIT',author:{'@type':'Person',name:'maxliebscher'}}

const nomesGrupo={lavouras:'Lavouras',perenes:'Pomares e culturas perenes',pastoPampa:'Pastagens e Pampa',cerrado:'Cerrado',
  caatinga:'Caatinga',mataAtlantica:'Mata Atlântica',amazonia:'Amazônia',pantanal:'Pantanal',quintal:'Quintal e horta'}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const metros=h=>(h<1?Math.round(h*100)+' cm':h.toLocaleString('pt-BR',{maximumFractionDigits:1})+' m')
function formaDeVida(p){
  if(p.floating)return 'aquática flutuante'
  if(p.woody)return p.height>=5?'árvore':'arbusto'
  return p.annual?'erva anual':'erva perene'
}
function naSeca(p){
  if(!p.woody)return p.annual?'anual: seca e é colhida':'perene: a parte aérea seca e rebrota nas chuvas'
  if(p.dryLeaves!=null)return 'perde parte das folhas na seca'
  return p.evergreen===false?'perde as folhas na seca':'sempre verde'
}
const ordemPaisagens=paisagensPorGrupo().flatMap(g=>g.paisagens??g.ids??[])
const todasPaisagens=ordemPaisagens.length?ordemPaisagens:Object.keys(paisagens)
const ondeOcorre=id=>todasPaisagens.filter(k=>brasilCommunities[k]?.species.includes(id))
const especies=Object.entries(brasilBiomas).flatMap(([g,ids])=>ids.map(id=>({id,g,p:brasilProfiles[id]})))

const CSS=`:root{--bg:#f3efe4;--ink:#1f3a24;--muted:#56664f;--line:#d9d2bf;--lime:#8fae44;--card:#fbf9f2}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:#2f6b3a}header,main,footer{max-width:960px;margin:0 auto;padding:0 20px}
header{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;padding-top:18px;padding-bottom:10px;border-bottom:1px solid var(--line)}
header strong{font:600 22px Georgia,serif;margin-right:auto}header strong a{color:var(--ink);text-decoration:none}
nav a{margin-right:14px;font-size:15px}nav a[aria-current]{font-weight:700;color:var(--ink)}
h1{font:600 34px/1.2 Georgia,serif;margin:28px 0 8px}h2{font:600 24px Georgia,serif;margin:36px 0 10px}h3{margin:24px 0 6px}
.resposta{background:var(--card);border-left:4px solid var(--lime);padding:14px 18px;border-radius:6px}
.botoes a{display:inline-block;margin:6px 8px 6px 0;padding:9px 16px;border-radius:99px;background:var(--ink);color:#f3efe4;text-decoration:none}
.botoes a.sec{background:transparent;color:var(--ink);border:1px solid var(--ink)}
table{border-collapse:collapse;width:100%;font-size:14.5px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
.card h3{margin:0;font:600 19px Georgia,serif}.card i{color:var(--muted)}.card ul{margin:8px 0 0;padding-left:18px;font-size:14.5px}
img{max-width:100%;height:auto;border-radius:8px}
footer{margin-top:48px;padding-top:16px;padding-bottom:40px;border-top:1px solid var(--line);font-size:14px;color:var(--muted)}`

function pagina({caminho,titulo,descricao,corpo,ld,nav}){
  const url=SITE+caminho
  const prefixo=caminho?'../':'./'
  const links=[['','Laboratório'],['sobre/','Sobre'],['especies/','Espécies'],['paisagens/','Paisagens']]
    .map(([c,n])=>`<a href="${prefixo}${c}"${c===nav?' aria-current="page"':''}>${n}</a>`).join('')
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<link rel="canonical" href="${url}">
<meta name="author" content="Kayque Rotondo">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Flora Brasil">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descricao)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}og.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Cerrado em 3D gerado pelo Flora Brasil">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(titulo)}">
<meta name="twitter:description" content="${esc(descricao)}">
<meta name="twitter:image" content="${SITE}og.png">
<link rel="icon" href="${prefixo}favicon.svg" type="image/svg+xml">
<link rel="alternate" type="text/plain" title="llms.txt" href="${SITE}llms.txt">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>
<style>${CSS}</style>
</head>
<body>
<header><strong><a href="${prefixo}">Flora Brasil</a></strong><nav>${links}<a href="${REPO}">GitHub</a><a href="${ITCH}">Baixar GLB</a></nav></header>
<main>
${corpo}
</main>
<footer>Flora Brasil, de <a href="https://github.com/kayquer">Kayque Rotondo</a>, sob licença MIT. Motor de vegetação do modo realista: <a href="https://github.com/maxliebscher/WeedsJS">WeedsJS</a>, de maxliebscher (MIT). Atualizado em ${new Date().toISOString().slice(0,10)}.</footer>
</body>
</html>
`
}
const migalhas=(itens)=>({'@type':'BreadcrumbList',itemListElement:itens.map(([n,c],i)=>({'@type':'ListItem',position:i+1,name:n,item:SITE+c}))})

export const RESUMO='Flora Brasil é uma biblioteca de vegetação procedural brasileira para Three.js e WebGPU, com 79 espécies e 39 paisagens em estilo realista e low poly, e um pacote de 395 modelos GLB.'

export const FAQ=[
  ['O que é o Flora Brasil?','Uma biblioteca JavaScript que gera plantas brasileiras em 3D para cenas Three.js: 79 espécies em estilo realista e low poly, 39 paisagens prontas (lavouras, pomares, Cerrado, Caatinga, Mata Atlântica, Amazônia, Pantanal, Pampa e quintal) e um pacote de 395 modelos GLB para Blender, Godot e Unity.'],
  ['Posso usar o Flora Brasil em projeto comercial?','Sim. O código está sob licença MIT. Mantenha o arquivo LICENSE, que traz o aviso de copyright do Flora Brasil e o do WeedsJS, motor de vegetação do modo realista.'],
  ['Preciso de WebGPU para usar?','Não. O modo realista usa o WebGPURenderer do Three.js, que passa para WebGL 2 quando o navegador não tem WebGPU. O modo low poly roda com o WebGLRenderer comum.'],
  ['Os modelos GLB funcionam no Blender, no Godot e no Unity?','Sim. Cada GLB tem a base em y = 0, altura em metros e cor por vértice em COLOR_0, sem texturas. São cinco arquivos por espécie: três variações, um na seca e um jovem.'],
  ['As espécies e paisagens são corretas do ponto de vista agronômico?','As espécies, os espaçamentos, o comportamento na seca e a composição das paisagens foram conferidos com Agroecologia, de Gliessman, e Manejo ecológico do solo, de Primavesi. O relatório está no repositório, em docs/VALIDACAO-AGRONOMICA.md.'],
  ['O que o laboratório no navegador mostra?','Cada paisagem em 3D com hora do dia (sol, lua e estrelas), chuva em quatro níveis com nuvens e relâmpagos, seca gradual (folhas caem, o capim vira palha, os ipês florescem), som ambiente gerado por IA, músicas lo-fi com ritmos brasileiros e um modo Explorar em primeira pessoa com WASD.'],
  ['Qual é a relação entre o Flora Brasil e o WeedsJS?','O WeedsJS, de maxliebscher, é o motor de vegetação do modo realista: geometria instanciada na GPU, vento, crescimento, estações e campos que acompanham a câmera. A flora brasileira, as paisagens, o modo low poly, o clima, o som e o laboratório são do Flora Brasil, de Kayque Rotondo.'],
  ['Como instalar?','O pacote ainda não está no npm. Instale do GitHub com: npm install three@0.187.0 github:kayquer/flora-brasil'],
]

function sobre(){
  const grupos=Object.entries(brasilBiomas).map(([g,ids])=>`<li><a href="../especies/#${g}">${esc(nomesGrupo[g]??g)}</a>: ${ids.length} espécies</li>`).join('')
  const corpo=`<h1>Flora Brasil: plantas brasileiras em 3D para Three.js</h1>
<p class="resposta"><strong>Resposta curta:</strong> ${esc(RESUMO)} O laboratório no navegador mostra cada paisagem com seca, chuva, hora do dia, som ambiente e passeio em primeira pessoa.</p>
<p class="botoes"><a href="../">Abrir o laboratório</a><a class="sec" href="${ITCH}">Baixar os 395 GLBs</a><a class="sec" href="${REPO}">Código no GitHub</a></p>
<img src="../midia/flora-brasil-demo.gif" alt="Passeio pelo laboratório: o sol atravessa o Cerrado, a seca avança, cai um temporal e o café sombreado aparece em low poly" width="540" height="304" loading="lazy">
<h2>O que tem no Flora Brasil</h2>
<ul>
<li><strong>79 espécies brasileiras</strong> com nome científico, altura, espaçamento e comportamento na seca, em nove grupos:<ul>${grupos}</ul></li>
<li><strong>39 paisagens</strong>, naturais e cultivadas, cada uma com o solo típico. <a href="../paisagens/">Ver todas</a>.</li>
<li><strong>Dois estilos.</strong> O realista roda no motor WeedsJS, com vento, crescimento, estações e contato. O low poly tem de 80 a cerca de 3.900 triângulos por planta, com cor por face e sem texturas.</li>
<li><strong>Pacote GLB</strong> com 395 modelos: cinco por espécie (três variações, seca e jovem) e um catálogo em JSON.</li>
<li><strong>Clima e som.</strong> Seca gradual, chuva com nuvens e relâmpagos, sol e lua pela hora do dia, ambiente sonoro por bioma e três músicas lo-fi (bossa nova, baião e choro).</li>
</ul>
<h2>Como usar</h2>
<pre><code>npm install three@0.187.0 github:kayquer/flora-brasil</code></pre>
<pre><code>import { createBiome } from 'flora-brasil'
const cerrado = createBiome({ biome: 'cerradoTipico', extent: 30, seed: 9 })
scene.add(cerrado.group)
// a cada quadro: cerrado.update(camera, segundos, vento)</code></pre>
<p>A documentação completa, com o modo low poly, os dados e o laboratório, está no <a href="${REPO}#readme">README do repositório</a>.</p>
<h2>Perguntas frequentes</h2>
${FAQ.map(([q,r])=>`<h3>${esc(q)}</h3>\n<p>${esc(r)}</p>`).join('\n')}
<h2>Autoria e créditos</h2>
<p>Flora Brasil é um projeto de <strong>Kayque Rotondo</strong>: a ideia, as espécies e paisagens brasileiras e sua validação agronômica, o modo low poly, o pacote GLB, o clima, o som e o laboratório.</p>
<p>O motor de vegetação do modo realista é o <a href="https://github.com/maxliebscher/WeedsJS">WeedsJS</a>, de maxliebscher, sob licença MIT. Dele vêm a geração das plantas na GPU, o vento, o crescimento, as estações e os campos que acompanham a câmera. O WeedsJS não tem relação oficial com este projeto. Sons e músicas foram gerados com a ElevenLabs.</p>`
  const ld={'@context':'https://schema.org','@graph':[
    {'@type':'SoftwareSourceCode','@id':SITE+'#codigo',name:'Flora Brasil',description:RESUMO,codeRepository:REPO,url:SITE,
      programmingLanguage:'JavaScript',runtimePlatform:'Three.js, WebGPU, WebGL 2',license:'https://opensource.org/licenses/MIT',
      author:AUTOR,isBasedOn:MOTOR,inLanguage:'pt-BR',keywords:'plantas brasileiras 3D, vegetação procedural, Three.js, WebGPU, low poly, GLB, Cerrado, Amazônia, Caatinga, Mata Atlântica'},
    {'@type':'FAQPage',mainEntity:FAQ.map(([q,r])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:r}}))},
    migalhas([['Flora Brasil',''],['Sobre','sobre/']])]}
  return pagina({caminho:'sobre/',nav:'sobre/',titulo:'Flora Brasil: 79 plantas brasileiras em 3D para Three.js e WebGPU',
    descricao:'Biblioteca de vegetação procedural brasileira para Three.js: 79 espécies e 39 paisagens em estilo realista e low poly, com seca, chuva, som e 395 modelos GLB.',corpo,ld})
}

function catalogoEspecies(catalogo){
  const porId=Object.fromEntries(catalogo.map(c=>[c.id,c]))
  const secoes=Object.entries(brasilBiomas).map(([g,ids])=>{
    const cards=ids.map(id=>{
      const p=brasilProfiles[id],c=porId[id],t=c?c.arquivos.map(a=>a.triangulos):[]
      const onde=ondeOcorre(id).map(k=>`<a href="../paisagens/#${k}">${esc(paisagens[k].nome)}</a>`).join(', ')
      return `<article class="card" id="${id}"><h3>${esc(p.label)}</h3><i>${esc(brasilTaxa[id]?.scientificName??p.scientificName??'')}</i>
<ul><li>${esc(formaDeVida(p))}, até ${metros(p.height)}</li><li>${esc(naSeca(p))}${p.dryBloom?'; floresce sem folhas no fim da seca':''}</li>
${onde?`<li>Aparece em: ${onde}</li>`:''}${t.length?`<li>GLB low poly: ${Math.min(...t)}–${Math.max(...t)} triângulos</li>`:''}
<li><a href="../?vista=especie&amp;especie=${id}">Ver em 3D</a> · <code>${id}</code></li></ul></article>`
    }).join('\n')
    return `<h2 id="${g}">${esc(nomesGrupo[g]??g)} <small>(${ids.length})</small></h2>\n<div class="cards">\n${cards}\n</div>`
  }).join('\n')
  const corpo=`<h1>79 espécies de plantas brasileiras em 3D</h1>
<p class="resposta"><strong>Resposta curta:</strong> o Flora Brasil tem 79 espécies brasileiras em nove grupos, de lavouras e pomares ao Cerrado, à Caatinga, à Mata Atlântica, à Amazônia, ao Pantanal, ao Pampa e ao quintal. Cada uma existe em estilo realista e low poly, com cinco modelos GLB (três variações, seca e jovem).</p>
<p>Alturas para a planta adulta. O link "Ver em 3D" abre a espécie no laboratório, com três exemplares no fundo de uma paisagem onde ela ocorre.</p>
${secoes}`
  const ld={'@context':'https://schema.org','@graph':[
    {'@type':'ItemList',name:'Espécies do Flora Brasil',numberOfItems:especies.length,itemListElement:especies.map((e,i)=>({'@type':'ListItem',position:i+1,
      item:{'@type':'Taxon',name:brasilTaxa[e.id]?.scientificName??e.p.label,alternateName:e.p.label,url:SITE+'especies/#'+e.id}}))},
    {'@type':'Dataset',name:'Flora Brasil: pacote de 395 modelos GLB de plantas brasileiras',description:'Cinco modelos low poly por espécie (três variações, seca e jovem), base em y = 0, altura em metros, cor por vértice, com catalogo.json.',
      creator:AUTOR,license:'https://opensource.org/licenses/MIT',url:ITCH,
      distribution:{'@type':'DataDownload',encodingFormat:'model/gltf-binary',contentUrl:ITCH}},
    migalhas([['Flora Brasil',''],['Espécies','especies/']])]}
  return pagina({caminho:'especies/',nav:'especies/',titulo:'79 espécies de plantas brasileiras em 3D (realista e low poly) · Flora Brasil',
    descricao:'Catálogo das 79 espécies do Flora Brasil: nome científico, altura, comportamento na seca, paisagens e modelos GLB low poly de cada planta brasileira.',corpo,ld})
}

function catalogoPaisagens(){
  const secoes=paisagensPorGrupo().map(gr=>{
    const ids=gr.paisagens??gr.ids??Object.keys(paisagens).filter(k=>paisagens[k].grupo===gr.id)
    const cards=ids.map(k=>{
      const p=paisagens[k],c=brasilCommunities[k]
      const sp=c.species.map(id=>`<a href="../especies/#${id}">${esc(brasilProfiles[id].label)}</a>`).join(', ')
      return `<article class="card" id="${k}"><h3>${esc(p.nome)}</h3><i>${p.tipo==='natural'?'bioma natural':'paisagem cultivada'}</i>
<p>${esc(p.descricao)}</p><ul>${p.solo?`<li>Solo: ${esc(p.solo.nome)}</li>`:''}<li>Espécies: ${sp}</li>
<li><a href="../?vista=paisagem&amp;paisagem=${k}">Ver em 3D</a> · <code>${k}</code></li></ul></article>`
    }).join('\n')
    return `<h2 id="${gr.id}">${esc(gr.nome)}</h2>\n<div class="cards">\n${cards}\n</div>`
  }).join('\n')
  const corpo=`<h1>39 paisagens brasileiras em 3D</h1>
<p class="resposta"><strong>Resposta curta:</strong> o Flora Brasil monta 39 paisagens com as espécies que convivem de verdade em cada lugar: biomas naturais (Amazônia, Mata Atlântica, Cerrado, Caatinga, Pantanal e Pampa) e paisagens cultivadas (lavouras, pomares, agroflorestas, pastagens e quintal), cada uma com o solo típico.</p>
${secoes}`
  const lista=Object.keys(paisagens)
  const ld={'@context':'https://schema.org','@graph':[
    {'@type':'ItemList',name:'Paisagens do Flora Brasil',numberOfItems:lista.length,itemListElement:lista.map((k,i)=>({'@type':'ListItem',position:i+1,
      item:{'@type':'Place',name:paisagens[k].nome,description:paisagens[k].descricao,url:SITE+'paisagens/#'+k}}))},
    migalhas([['Flora Brasil',''],['Paisagens','paisagens/']])]}
  return pagina({caminho:'paisagens/',nav:'paisagens/',titulo:'39 paisagens brasileiras em 3D: biomas e lavouras · Flora Brasil',
    descricao:'As 39 paisagens do Flora Brasil: Cerrado, Caatinga, Amazônia, Mata Atlântica, Pantanal, Pampa, lavouras, pomares e quintal, com espécies e solo de cada uma.',corpo,ld})
}

function llms(){
  return `# Flora Brasil

> ${RESUMO}

Projeto de Kayque Rotondo, licença MIT. O modo realista roda no motor de vegetação WeedsJS, de maxliebscher (MIT).

- [Laboratório 3D no navegador](${SITE}): paisagens, espécies e coleção, com hora do dia, chuva, seca, som e modo Explorar.
- [Sobre e perguntas frequentes](${SITE}sobre/)
- [Catálogo das 79 espécies](${SITE}especies/)
- [Catálogo das 39 paisagens](${SITE}paisagens/)
- [Código e documentação no GitHub](${REPO})
- [Pacote de 395 modelos GLB](${ITCH})
- [Texto completo para modelos de linguagem](${SITE}llms-full.txt)
`
}
function llmsFull(catalogo){
  const porId=Object.fromEntries(catalogo.map(c=>[c.id,c]))
  const linhas=[llms(),'## Perguntas frequentes\n',...FAQ.map(([q,r])=>`### ${q}\n\n${r}\n`),'## Espécies\n']
  for(const [g,ids] of Object.entries(brasilBiomas)){
    linhas.push(`### ${nomesGrupo[g]??g}\n`)
    for(const id of ids){
      const p=brasilProfiles[id],onde=ondeOcorre(id).map(k=>paisagens[k].nome).join(', ')
      linhas.push(`- ${p.label} (*${brasilTaxa[id]?.scientificName??''}*), id \`${id}\`: ${formaDeVida(p)}, até ${metros(p.height)}; ${naSeca(p)}${onde?`; aparece em ${onde}`:''}.${porId[id]?' GLB com '+porId[id].arquivos.length+' arquivos.':''}`)
    }
    linhas.push('')
  }
  linhas.push('## Paisagens\n')
  for(const k of Object.keys(paisagens)){
    const p=paisagens[k]
    linhas.push(`- ${p.nome} (\`${k}\`, ${p.tipo==='natural'?'bioma natural':'paisagem cultivada'}): ${p.descricao}${p.solo?' Solo: '+p.solo.nome+'.':''} Espécies: ${brasilCommunities[k].species.map(id=>brasilProfiles[id].label).join(', ')}.`)
  }
  return linhas.join('\n')+'\n'
}

export async function geraSite(dist='dist'){
  const catalogo=JSON.parse(await readFile('dist-glb/catalogo.json','utf8').catch(()=> '[]'))
  for(const d of ['sobre','especies','paisagens','midia'])await mkdir(`${dist}/${d}`,{recursive:true})
  await writeFile(`${dist}/sobre/index.html`,sobre())
  await writeFile(`${dist}/especies/index.html`,catalogoEspecies(catalogo))
  await writeFile(`${dist}/paisagens/index.html`,catalogoPaisagens())
  await writeFile(`${dist}/llms.txt`,llms())
  await writeFile(`${dist}/llms-full.txt`,llmsFull(catalogo))
  const bots=['GPTBot','OAI-SearchBot','ChatGPT-User','ClaudeBot','Claude-SearchBot','Claude-User','PerplexityBot','Perplexity-User','Google-Extended','Applebot-Extended','Bingbot','Googlebot']
  await writeFile(`${dist}/robots.txt`,bots.map(b=>`User-agent: ${b}\nAllow: /\n`).join('\n')+`\nUser-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`)
  const hoje=new Date().toISOString().slice(0,10)
  await writeFile(`${dist}/sitemap.xml`,`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`+
    ['','sobre/','especies/','paisagens/'].map(c=>`  <url><loc>${SITE}${c}</loc><lastmod>${hoje}</lastmod></url>`).join('\n')+'\n</urlset>\n')
  await writeFile(`${dist}/favicon.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1f3a24"/><path d="M32 54V30" stroke="#c9a76a" stroke-width="4" stroke-linecap="round"/><path d="M32 32C18 30 12 20 14 10c12 0 20 8 18 22zm0 0c12-4 18-12 18-22-12 0-20 8-18 22z" fill="#8fae44"/></svg>`)
}
