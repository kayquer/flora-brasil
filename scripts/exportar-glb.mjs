// Exporta o pacote low poly em GLB: por espécie, 3 variantes no pico,
// a variante 0 na seca e a variante 0 jovem. Também grava catalogo.json.
// Uso: node scripts/exportar-glb.mjs [--saida dist-glb] [--grupo caatinga]
import {mkdir,writeFile} from 'node:fs/promises'
import {Mesh,MeshStandardMaterial,Scene} from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {brasilBiomas,brasilProfiles} from '../src/brasil/index.js'
import {createLowPolyGeometry,lowPolyBuilders} from '../src/lowpoly/index.js'

// O GLTFExporter usa FileReader para montar o binário; o Node não tem.
globalThis.FileReader??=class{
  readAsArrayBuffer(blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend?.({target:this})})}
  readAsDataURL(blob){blob.arrayBuffer().then(b=>{this.result='data:'+(blob.type||'application/octet-stream')+';base64,'+Buffer.from(b).toString('base64');this.onloadend?.({target:this})})}
}

const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d}
const saida=arg('saida','dist-glb'),grupo=arg('grupo',null)
const exporter=new GLTFExporter()
const material=new MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.88,metalness:0,name:'flora_lowpoly'})

const formas=[
  ...[0,1,2].map(variant=>({sufixo:'v'+(variant+1),variant,growth:1,season:'peak'})),
  {sufixo:'seca',variant:0,growth:1,season:'winter'},
  {sufixo:'jovem',variant:0,growth:.4,season:'spring'}
]

const catalogo=[]
for(const [g,ids] of Object.entries(brasilBiomas)){
  if(grupo&&g!==grupo)continue
  await mkdir(`${saida}/${g}`,{recursive:true})
  for(const id of ids){
    if(!lowPolyBuilders[id])continue
    const p=brasilProfiles[id],arquivos=[]
    for(const f of formas){
      const geometry=createLowPolyGeometry(id,{variant:f.variant,growth:f.growth,season:f.season,cached:false})
      const mesh=new Mesh(geometry,material)
      mesh.name=`${id}_${f.sufixo}`
      const scene=new Scene();scene.name=mesh.name;scene.add(mesh)
      const glb=await exporter.parseAsync(scene,{binary:true})
      const nome=`${g}/${id}_${f.sufixo}.glb`
      await writeFile(`${saida}/${nome}`,Buffer.from(glb))
      arquivos.push({arquivo:nome,triangulos:geometry.userData.triangles,altura:+geometry.boundingBox.max.y.toFixed(2)})
      geometry.dispose()
    }
    catalogo.push({id,nome:p.label,cientifico:p.scientificName,grupo:g,altura_m:p.height,arquivos})
    console.log(id,arquivos.map(a=>a.triangulos).join('/'))
  }
}
await writeFile(`${saida}/catalogo.json`,JSON.stringify(catalogo,null,2))
console.log(catalogo.length+' espécies, '+catalogo.length*formas.length+' arquivos em '+saida)
