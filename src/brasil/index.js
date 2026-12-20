// Flora brasileira: agrega os módulos de bioma. Não importa o motor realista,
// então a versão low poly pode usar os mesmos perfis sem WebGPU.
import * as lavouras from './lavouras.js'
import * as perenes from './perenes.js'
import * as pastoPampa from './pasto-pampa.js'
import * as cerrado from './cerrado.js'
import * as caatinga from './caatinga.js'
import * as mataAtlantica from './mata-atlantica.js'
import * as amazonia from './amazonia.js'
import * as pantanal from './pantanal.js'
import * as quintal from './quintal.js'

export const brasilModules=Object.freeze({lavouras,perenes,pastoPampa,cerrado,caatinga,mataAtlantica,amazonia,pantanal,quintal})

function merge(key){
  const out={}
  for(const [modulo,m] of Object.entries(brasilModules)){
    for(const [id,value] of Object.entries(m[key])){
      if(Object.hasOwn(out,id))throw new Error(`flora-brasil: id repetido "${id}" em ${modulo}.${key}`)
      out[id]=value
    }
  }
  return out
}

export const brasilTaxa=Object.freeze(merge('taxa'))
const profiles=merge('profiles')
// O nome científico entra no perfil, como em namedProfiles.
for(const [id,p] of Object.entries(profiles))profiles[id]=Object.freeze({...p,...brasilTaxa[id]})
export const brasilProfiles=Object.freeze(profiles)
export const brasilShapes=Object.freeze(merge('shapes'))
export const brasilCommunities=Object.freeze(merge('communities'))

// Grupos para catálogos e menus: bioma -> lista de ids.
export const brasilBiomas=Object.freeze(Object.fromEntries(Object.entries(brasilModules)
  .map(([k,m])=>[k,Object.freeze(Object.keys(m.profiles))])))

export function brasilShape(kind,b,rng,helpers,variant,compact){
  const shape=brasilShapes[kind]
  if(!shape)throw new RangeError('Forma brasileira ausente: '+kind)
  shape(b,rng,helpers,variant,compact)
}
export {paisagens,gruposPaisagem,tiposPaisagem,paisagensPorGrupo} from './paisagens.js'
