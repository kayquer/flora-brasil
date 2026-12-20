import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Box3} from 'three'
import {plantCatalog,getPlantData,getPlantTemplate} from 'flora-brasil/geometry'
import {createWildPlant,createBiome} from 'flora-brasil'
import {brasilModules,brasilProfiles,brasilCommunities} from '../src/brasil/index.js'
import {lowPolyBuilders,createLowPolyGeometry,createLowPolyField,lowPolyVariants} from '../src/lowpoly/index.js'

// BIOMA=caatinga node --test test/brasil.test.mjs testa só um módulo.
// Nomes dos módulos: chaves de brasilModules (lavouras, perenes, pastoPampa,
// cerrado, caatinga, mataAtlantica, amazonia, pantanal, quintal).
const only=process.env.BIOMA
if(only&&!Object.hasOwn(brasilModules,only))throw new Error('BIOMA desconhecido: '+only)
const modules=Object.entries(brasilModules).filter(([k])=>!only||k===only)
const ids=modules.flatMap(([,m])=>Object.keys(m.profiles))
const communities=modules.flatMap(([,m])=>Object.keys(m.communities))

function heightOf(positions){
  let max=-Infinity
  for(let i=1;i<positions.length;i+=3)max=Math.max(max,positions[i])
  return max
}

test('cada espécie tem perfil, nome científico, forma realista e forma low poly',()=>{
  for(const [nome,m] of modules){
    for(const id of Object.keys(m.profiles)){
      assert.match(id,/^[a-z][A-Za-z0-9]*$/,id+': id em camelCase sem acento')
      const p=brasilProfiles[id]
      assert.ok(p.brasil&&p.bioma&&p.label&&p.habitat,id+' perfil')
      assert.ok(p.scientificName&&p.nameScope,id+' taxonomia')
      assert.equal(typeof m.shapes[id],'function',id+' forma realista')
      assert.equal(typeof lowPolyBuilders[id],'function',id+' forma low poly')
      assert.ok(plantCatalog[id],id+' no catálogo do motor')
    }
    for(const id of Object.keys(m.shapes))assert.ok(m.profiles[id],nome+': forma sem perfil '+id)
  }
})

test('formas realistas: todos os níveis finitos, indexados e na altura do perfil',()=>{
  for(const id of ids){
    const info=plantCatalog[id],p=brasilProfiles[id]
    for(let variant=0;variant<info.variants;variant++){
      for(const lod of [...info.lods,'stand']){
        const raw=getPlantTemplate(id,{variant,lod})
        for(const a of Object.values(raw.attributes))assert.ok(a.array.every(Number.isFinite),`${id} v${variant} ${lod} finito`)
        assert.ok(raw.count>0,`${id} v${variant} ${lod} sem triângulos`)
        const d=getPlantData(id,{variant,lod})
        assert.ok(d.index.length,`${id} ${lod} índice`)
      }
      const near=getPlantData(id,{variant,lod:'near'})
      const top=heightOf(near.attributes.position.array??near.attributes.position)
      assert.ok(top>p.height*.45&&top<p.height*1.8,`${id} v${variant}: altura ${top.toFixed(2)} vs perfil ${p.height}`)
    }
  }
})

test('formas low poly: finitas, poucas faces e na altura do perfil',()=>{
  for(const id of ids){
    const p=brasilProfiles[id]
    const budget=p.woody?4000:1500
    for(let variant=0;variant<lowPolyVariants;variant++){
      for(const [growth,season] of [[1,'peak'],[.4,'spring'],[1,'winter']]){
        const g=createLowPolyGeometry(id,{variant,growth,season,cached:false})
        const pos=g.attributes.position.array
        assert.ok(pos.length>=27&&pos.every(Number.isFinite),`${id} v${variant} ${season} finito`)
        assert.equal(pos.length,g.attributes.color.array.length)
        assert.ok(g.userData.triangles<=budget,`${id} v${variant}: ${g.userData.triangles} triângulos > ${budget}`)
        if(growth===1&&season==='peak'){
          const top=new Box3().setFromBufferAttribute(g.attributes.position).max.y
          assert.ok(top>p.height*.45&&top<p.height*1.8,`${id} v${variant} low poly: altura ${top.toFixed(2)} vs ${p.height}`)
        }
        g.dispose()
      }
    }
  }
})

function look(distance){
  const c=new PerspectiveCamera(55,1.8,.01,120)
  c.position.set(0,1.6,distance);c.lookAt(0,.8,0);c.updateMatrixWorld()
  return c
}

test('campos realistas e comunidades sobem e descem sem erro',()=>{
  for(const id of ids){
    const field=createWildPlant({species:id,extent:4,seed:7})
    for(const d of [2,8,20])field.update(look(d),d*.1,.5)
    field.dispose()
  }
  for(const biome of communities){
    for(const id of brasilCommunities[biome].species)assert.ok(brasilProfiles[id],biome+': espécie brasileira '+id)
    const field=createBiome({biome,extent:5,seed:11})
    for(const d of [3,12])field.update(look(d),d*.1,.5)
    field.dispose()
  }
})

test('campos low poly por espécie e por bioma',()=>{
  for(const id of ids){
    const f=createLowPolyField({species:id,extent:6,seed:3})
    assert.ok(f.count>0,id+' campo vazio')
    f.dispose()
  }
  for(const biome of communities){
    const f=createLowPolyField({biome,extent:12,seed:5})
    assert.ok(f.count>0,biome+' campo vazio')
    f.dispose()
  }
})
