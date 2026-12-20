import {MeshStandardNodeMaterial,DoubleSide,BufferAttribute} from 'three/webgpu'
import {brasilProfiles} from '../brasil/index.js'
import {positionLocal,positionGeometry,uniform,vec3,sin,max,float,mix,smoothstep,vertexColor,fract,dot,color,instanceIndex,varying,attribute} from 'three/tsl'

// Material low poly para WebGPURenderer (e o fallback WebGL 2 dele).
// No three r187 o positionNode é aplicado depois da instância: a altura do
// vento vem da geometria crua e a fase da posição já instanciada.
// dryness (0 a 1) amarela as faces verdes aos poucos, em manchas por
// planta; wetness escurece tudo, como folha molhada de chuva.
export function createLowPolyNodeMaterial({wind=true,roughness=.88}={}){
  const material=new MeshStandardNodeMaterial({flatShading:true,roughness,metalness:0,side:DoubleSide})
  const time=uniform(0),strength=uniform(.5),direction=uniform(vec3(.93,0,.36))
  const dryness=uniform(0),wetness=uniform(0)
  material.userData.windNodes={time,strength,direction}
  material.userData.climateNodes={dryness,wetness}
  if(wind){
    const h=max(positionGeometry.y,float(0))
    const phase=positionLocal.x.mul(.73).add(positionLocal.z.mul(.51))
    const sway=sin(time.mul(1.7).add(phase)).mul(.6).add(sin(time.mul(3.1).add(phase.mul(1.7))).mul(.25)).mul(strength)
    // h²/(h+6): capim de 1 m ~1 cm, árvore de 40 m ~2 m de balanço.
    const bend=h.mul(h).div(h.add(6)).mul(.06).mul(sway)
    material.positionNode=positionLocal.add(vec3(direction.x.mul(bend),0,direction.z.mul(bend)))
  }
  const base=vertexColor()
  const green=base.y.sub(max(base.x,base.z))
  // Cada planta seca num ponto próprio: o campo passa por verde, oliva e palha.
  const rank=varying(fract(sin(float(instanceIndex).mul(12.9898).add(1.7)).mul(43758.5453)))
  const turn=smoothstep(rank.mul(.8),rank.mul(.8).add(.2),dryness).mul(smoothstep(.005,.06,green)).mul(attribute('secura','float'))
  const luma=dot(base,vec3(.299,.587,.114))
  const straw=color(0xc2a564).mul(luma.mul(2.2).add(.25))
  const dry=mix(base,straw,turn.mul(.85))
  material.colorNode=dry.mul(float(1).sub(wetness.mul(.28)))
  material.roughnessNode=float(roughness).sub(wetness.mul(.45))
  return material
}

// Quanto cada espécie amarela na seca: capins e anuais viram palha, as
// caducifólias amarelam antes de cair, as sempre-verdes quase não mudam.
export function securaDe(species){
  const p=brasilProfiles[species]
  if(!p)return 1
  if(p.floating)return .1
  if(!p.woody)return 1
  if(p.evergreen===false)return .9
  return p.dryLeaves!=null?.5:.15
}
// O material de clima lê o atributo 'secura'. Use em toda geometria low poly
// desenhada com ele (createLowPolyField já faz isso).
export function prepareLowPolyClimate(geometry){
  if(geometry.attributes.secura)return geometry
  const n=geometry.attributes.position.count
  geometry.setAttribute('secura',new BufferAttribute(new Float32Array(n).fill(securaDe(geometry.userData.species)),1))
  return geometry
}

export function updateLowPolyNodeMaterial(material,seconds,wind=.5){
  const n=material.userData.windNodes
  if(!n)return
  n.time.value=seconds;n.strength.value=wind
}

// Seca (0 a 1) e chuva (0 a 1) em tempo real, sem recompilar.
export function setLowPolyClimate(material,{dryness,wetness}={}){
  const c=material.userData.climateNodes
  if(!c)return
  if(dryness!=null)c.dryness.value=Math.max(0,Math.min(1,dryness))
  if(wetness!=null)c.wetness.value=Math.max(0,Math.min(1,wetness))
}
