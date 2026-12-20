import {Group,InstancedMesh,Matrix4,Quaternion,Vector3,Color,MeshStandardMaterial,DoubleSide} from 'three'
import {brasilProfiles,brasilBiomas,brasilCommunities,brasilTaxa} from '../brasil/index.js'
import {lowBuilder} from './construtor.js'
import * as lavouras from './especies/lavouras.js'
import * as perenes from './especies/perenes.js'
import * as pastoPampa from './especies/pasto-pampa.js'
import * as cerrado from './especies/cerrado.js'
import * as caatinga from './especies/caatinga.js'
import * as mataAtlantica from './especies/mata-atlantica.js'
import * as amazonia from './especies/amazonia.js'
import * as pantanal from './especies/pantanal.js'
import * as quintal from './especies/quintal.js'

export {lowBuilder}
export {brasilProfiles,brasilBiomas,brasilCommunities,brasilTaxa}

const builders={}
for(const m of [lavouras,perenes,pastoPampa,cerrado,caatinga,mataAtlantica,amazonia,pantanal,quintal]){
  for(const [id,fn] of Object.entries(m.lowpoly)){
    if(Object.hasOwn(builders,id))throw new Error('flora-brasil low poly: id repetido '+id)
    builders[id]=fn
  }
}
export const lowPolyBuilders=Object.freeze(builders)
export const lowPolySeasons=Object.freeze(['peak','spring','summer','autumn','winter'])
export const lowPolyVariants=3

// Gerador determinístico (mulberry32), igual em navegador e Node.
export function random(seed){
  let a=seed>>>0
  return ()=>{
    a=a+0x6D2B79F5>>>0
    let t=a
    t=Math.imul(t^t>>>15,t|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return((t^t>>>14)>>>0)/4294967296
  }
}

const cache=new Map()

// Geometria low poly de uma espécie. growth em [0,1] encolhe e tira órgãos
// tardios (flor, fruto); season segue o motor ('winter' = seca).
export function createLowPolyGeometry(species,{seed=0,variant=0,growth=1,season='peak',cached=true}={}){
  const build=builders[species]
  if(!build)throw new RangeError('Espécie low poly desconhecida: '+species)
  if(!Number.isInteger(variant)||variant<0||variant>=lowPolyVariants)throw new RangeError('variant inválida')
  if(!lowPolySeasons.includes(season))throw new RangeError('season inválida')
  const g01=Math.max(0,Math.min(1,growth))
  const key=species+'|'+seed+'|'+variant+'|'+g01.toFixed(2)+'|'+season
  if(cached&&cache.has(key))return cache.get(key)
  const rng=random(0x51a7e+variant*7919+seed*104729+(species.length*131))
  const lb=lowBuilder(rng)
  build(lb,rng,{variant,growth:g01,season,profile:brasilProfiles[species]})
  const geometry=lb.finish()
  // Plantas jovens: escala uniforme a partir da raiz.
  if(g01<1){const s=.25+.75*g01;geometry.scale(s,s,s);geometry.computeBoundingSphere()}
  Object.assign(geometry.userData,{species,variant,seed,growth:g01,season,...brasilTaxa[species],
    label:brasilProfiles[species]?.label})
  geometry.name=species+'_v'+variant
  if(cached)cache.set(key,geometry)
  return geometry
}

export function clearLowPolyCache(){
  for(const g of cache.values())g.dispose()
  cache.clear()
}

// Material com faces chapadas e vento opcional. O vento curva o topo da
// planta (altura²) com fase pela posição da instância. Funciona com
// WebGLRenderer. No WebGPURenderer use createLowPolyNodeMaterial do
// módulo 'flora-brasil/lowpoly/webgpu'.
export function createLowPolyMaterial({wind=true,roughness=.88,flatShading=true}={}){
  const material=new MeshStandardMaterial({vertexColors:true,flatShading,roughness,metalness:0,side:DoubleSide})
  const uniforms={uTime:{value:0},uWind:{value:.5},uDirection:{value:new Vector3(.93,0,.36)}}
  material.userData.wind=uniforms
  if(wind)material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='uniform float uTime;\nuniform float uWind;\nuniform vec3 uDirection;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      {
        vec3 root=vec3(0.);
        #ifdef USE_INSTANCING
          root=instanceMatrix[3].xyz;
        #endif
        float h=max(transformed.y,0.);
        float phase=root.x*.73+root.z*.51;
        float sway=(sin(uTime*1.7+phase)*.6+sin(uTime*3.1+phase*1.7)*.25)*uWind;
        float bend=h*h/(h+6.)*.06*sway;
        transformed.xz+=uDirection.xz*bend;
      }`)
  }
  material.customProgramCacheKey=()=>'flora-brasil-lowpoly-'+wind
  return material
}

export function updateLowPolyMaterial(material,seconds,wind=.5){
  const u=material.userData.wind,n=material.userData.windNodes
  if(u){u.uTime.value=seconds;u.uWind.value=wind}
  if(n){n.time.value=seconds;n.strength.value=wind}
}

// Mistura de um bioma: peso = fatia do chão de cada espécie. A primeira da
// lista domina; as demais dividem o resto.
export function biomeMix(biome){
  const c=brasilCommunities[biome]
  if(!c)throw new RangeError('Bioma brasileiro desconhecido: '+biome)
  return Object.fromEntries(c.species.map((id,i)=>[id,i===0?1.4:1/(1+.15*i)]))
}

// Campo instanciado: grade com jitter por espécie, cada espécie no seu
// espaçamento. mix: {id: peso}. heightAt(x,z) dá a altura do terreno;
// densityAt(x,z) em [0,1] corta plantas (estradas, clareiras).
export function createLowPolyField({species=null,mix=null,biome=null,extent=10,seed=713,density=1,
  heightAt=null,densityAt=null,material=createLowPolyMaterial(),growth=1,season='peak',scaleVariation=.18,
  maxInstances=20000,prepare=null}={}){
  // prepare(geometry): ajuste da geometria em cache antes do uso (ex.: o
  // atributo de clima de prepareLowPolyClimate, em 'flora-brasil/lowpoly/webgpu').
  const pronta=g=>prepare?prepare(g):g
  if(biome)mix=biomeMix(biome)
  if(species)mix={[species]:1}
  if(!mix||!Object.keys(mix).length)throw new RangeError('Informe species, mix ou biome')
  for(const id of Object.keys(mix))if(!builders[id])throw new RangeError('Espécie low poly desconhecida: '+id)
  const group=new Group()
  group.name='Flora low poly'
  const total=Object.values(mix).reduce((a,b)=>a+b,0)
  const rng=random(seed)
  const roots=Object.fromEntries(Object.keys(mix).map(id=>[id,[[],[],[]]]))
  const clearOf=id=>{const p=brasilProfiles[id];return Math.max(.03,p.clearance??p.spacing*.5)}
  // As espécies de copa larga entram primeiro; as miúdas ocupam o resto.
  const order=Object.keys(mix).sort((a,b)=>clearOf(b)-clearOf(a))
  const maxClear=Math.max(...order.map(clearOf))
  const buckets=new Map(),key=(i,j)=>i+','+j
  let placed=0
  // Mesma espécie: afastamento próprio. Espécies diferentes: o menor dos
  // dois, para o capim crescer sob a copa sem encostar no tronco.
  function near(id,x,z,clear){
    const bi=Math.floor(x/maxClear),bj=Math.floor(z/maxClear)
    for(let i=bi-1;i<=bi+1;i++)for(let j=bj-1;j<=bj+1;j++){
      for(const o of buckets.get(key(i,j))??[]){
        const d=o.id===id?clear:Math.min(clear,o.clear)
        if((o.x-x)**2+(o.z-z)**2<d*d)return true
      }
    }
    return false
  }
  for(const id of order){
    const p=brasilProfiles[id],share=mix[id]/total,clear=clearOf(id)
    // Célula pela área: a fatia do chão vira número de plantas no espaçamento da espécie.
    const cell=Math.max(.04,p.spacing/Math.sqrt(share*density))
    const n=Math.ceil(extent*2/cell)
    for(let i=0;i<n&&placed<maxInstances;i++)for(let j=0;j<n;j++){
      const x=-extent+(i+.5+(rng()-.5)*.9)*cell,z=-extent+(j+.5+(rng()-.5)*.9)*cell
      if(densityAt&&rng()>densityAt(x,z))continue
      if(near(id,x,z,clear))continue
      const k=key(Math.floor(x/maxClear),Math.floor(z/maxClear))
      if(!buckets.has(k))buckets.set(k,[])
      buckets.get(k).push({id,x,z,clear})
      roots[id][Math.floor(rng()*3)].push({x,z,yaw:rng()*Math.PI*2,scale:1+(rng()-.5)*2*scaleVariation})
      if(++placed>=maxInstances)break
    }
  }
  const occupied={length:placed}
  const m=new Matrix4(),q=new Quaternion(),up=new Vector3(0,1,0),pos=new Vector3(),scl=new Vector3()
  const meshes=[]
  for(const [id,variants] of Object.entries(roots))for(const [variant,list] of variants.entries()){
    if(!list.length)continue
    const geometry=pronta(createLowPolyGeometry(id,{variant,growth,season}))
    const mesh=new InstancedMesh(geometry,material,list.length)
    mesh.name=id+'_v'+variant
    mesh.userData.lowpoly={id,variant}
    list.forEach((r,k)=>{
      pos.set(r.x,heightAt?heightAt(r.x,r.z):0,r.z)
      q.setFromAxisAngle(up,r.yaw);scl.setScalar(r.scale)
      mesh.setMatrixAt(k,m.compose(pos,q,scl))
    })
    mesh.instanceMatrix.needsUpdate=true
    mesh.computeBoundingSphere()
    mesh.castShadow=true;mesh.receiveShadow=true
    group.add(mesh);meshes.push(mesh)
  }
  let stage={growth,season}
  // Crescimento e estação em tempo real: troca só a geometria (em cache),
  // as instâncias e o material ficam.
  function regrow(change){
    const next={...stage,...change}
    if(next.growth===stage.growth&&next.season===stage.season)return
    stage=next
    const g=Math.round(Math.max(0,Math.min(1,stage.growth))*50)/50
    for(const mesh of meshes){
      const {id,variant}=mesh.userData.lowpoly
      mesh.geometry=pronta(createLowPolyGeometry(id,{variant,growth:g,season:stage.season}))
      mesh.computeBoundingSphere()
    }
  }
  return {
    group,meshes,material,count:occupied.length,
    update(seconds,wind=.5){updateLowPolyMaterial(material,seconds,wind)},
    setGrowth(value){regrow({growth:value})},
    setSeason(value){
      if(!lowPolySeasons.includes(value))throw new RangeError('season inválida')
      regrow({season:value})
    },
    dispose(){group.removeFromParent();for(const mesh of meshes)mesh.dispose()}
  }
}

export const lowPolyCatalog=Object.freeze(Object.fromEntries(Object.keys(builders).map(id=>[id,Object.freeze({
  id,label:brasilProfiles[id]?.label,bioma:brasilProfiles[id]?.bioma,height:brasilProfiles[id]?.height,...brasilTaxa[id]})])))

export const terra=new Color(0x6b4a2e)
