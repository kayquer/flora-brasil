// Triângulos por nível de detalhe das espécies brasileiras (realista e low poly).
// Uso: node scripts/peso-brasil.mjs [--grupo cerrado]
import {plantCatalog,getPlantTemplate} from 'flora-brasil/geometry'
import {brasilBiomas} from '../src/brasil/index.js'
import {createLowPolyGeometry} from '../src/lowpoly/index.js'

const i=process.argv.indexOf('--grupo'),grupo=i>0?process.argv[i+1]:null
const linhas=[]
for(const [g,ids] of Object.entries(brasilBiomas)){
  if(grupo&&g!==grupo)continue
  for(const id of ids){
    const info=plantCatalog[id],t={}
    for(const lod of [...info.lods,'stand'])t[lod]=Math.round(getPlantTemplate(id,{lod,variant:0}).count/3)
    const low=createLowPolyGeometry(id,{variant:0,cached:false})
    linhas.push({grupo:g,id,...t,lowpoly:low.userData.triangles})
    low.dispose()
  }
}
linhas.sort((a,b)=>b.far-a.far)
console.table(linhas)
