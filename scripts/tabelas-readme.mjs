// Gera as tabelas de espécies e paisagens do README a partir dos dados.
import {readFileSync} from 'node:fs'
import {brasilProfiles,brasilBiomas,brasilCommunities} from '../src/brasil/index.js'
const cat=JSON.parse(readFileSync('dist-glb/catalogo.json','utf8'))
const nomes={lavouras:'Lavouras',perenes:'Culturas perenes',pastoPampa:'Pasto e Pampa',cerrado:'Cerrado',caatinga:'Caatinga',mataAtlantica:'Mata Atlântica',amazonia:'Amazônia',pantanal:'Pantanal',quintal:'Quintal e horta'}
const out=[]
for(const [g,ids] of Object.entries(brasilBiomas)){
  out.push(`### ${nomes[g]??g}\n`,'| Espécie | Nome científico | Altura | `id` | Triângulos low poly |','| --- | --- | --- | --- | --- |')
  for(const id of ids){
    const c=cat.find(x=>x.id===id),p=brasilProfiles[id]
    const t=c.arquivos.map(a=>a.triangulos),lo=Math.min(...t),hi=Math.max(...t)
    out.push(`| ${c.nome} | *${c.cientifico}* | ${String(p.height).replace('.',',')} m | \`${id}\` | ${lo===hi?lo:lo+'–'+hi} |`)
  }
  out.push('')
}
out.push('### Paisagens\n','| Paisagem | Espécies |','| --- | --- |')
for(const [k,c] of Object.entries(brasilCommunities)) out.push(`| \`${k}\` | ${c.species.map(id=>cat.find(x=>x.id===id).nome).join(', ')} |`)
console.log(out.join('\n'))
