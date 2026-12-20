// Perfis e taxonomia da flora brasileira. Mesmo contrato dos perfis de
// species.js: dimensões em metros locais, espaçamento antes das máscaras.
//
// Estações: o motor usa peak/spring/summer/autumn/winter. Na flora brasileira
// 'winter' é a estação seca (maio a setembro no Brasil central) e 'summer'
// a chuvosa. Espécies caducifólias da seca usam evergreen:false (perdem folha
// em 'winter'; dormant não tem efeito na flora brasileira); as perenes usam
// evergreen:true.

export function profile(bioma,label,habitat,height,pitch,clearance,flex,detail,mid,green,gold,blooms=false,traits={}){
  const basal=habitat==='pasture'
  return Object.freeze({label,habitat,bioma,brasil:true,height,rowSpacing:pitch,spacing:pitch*.91,
    clearance,flex,detail,mid,green,gold,blooms,basal,branched:true,
    spread:basal?.22:.29,retention:basal?.72:.81,floor:basal?.16:.45,thin:basal?.32:.11,
    earth:habitat==='water'?0x3c3225:0x6b4a2e,...traits})
}

// Árvores e palmeiras: distâncias de detalhe maiores, pouca flexão.
export function tree(bioma,label,habitat,height,pitch,green,gold,traits={}){
  return profile(bioma,label,habitat,height,pitch,pitch*.55,.03,Math.max(6,height*1.1),Math.max(14,height*2.4),
    green,gold,!!traits.blooms,{woody:true,evergreen:true,spread:.12,retention:.95,floor:.85,thin:.03,...traits})
}

const name=(scientificName,nameScope='species')=>Object.freeze({scientificName,nameScope})
export const species=s=>name(s)
export const genus=s=>name(s,'genus')
export const family=s=>name(s,'family')
export const reference=s=>name(s,'reference')
export const hybrid=s=>name(s,'hybrid')

// Comunidade para createBiome/createCommunity: mesma assinatura de community.js.
export function community(height,moisture,disturbance,maturity,grass,list){
  return Object.freeze({height,moisture,disturbance,maturity,grass,species:Object.freeze(list),brasil:true})
}
