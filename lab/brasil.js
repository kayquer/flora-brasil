// Laboratório da flora brasileira. Parte das páginas do WeedsJS (habitats e
// espécimes) e acrescenta céu com hora do dia, chuva, seca contínua e um modo
// de explorar a cena em primeira pessoa.
// Três vistas:
//  - paisagem: uma paisagem inteira em volta da câmera; as espécies viram links;
//  - especie: uma planta (três exemplares), no chão e no fundo de uma
//    paisagem onde ela ocorre; as paisagens dela viram links;
//  - colecao: todas as espécies de um grupo lado a lado.
// Espécie e paisagem nunca se misturam numa combinação que não existe.
// Parâmetros de URL: vista, modo, paisagem, especie, grupo, seca, crescimento,
// vento, quantidade, alcance, hora, chuva, gl.
import * as T from 'three/webgpu'
import {uniform,smoothstep,positionWorld,cameraPosition,float,length,texture,uv,vec2,vec3,mix,max,asin} from 'three/tsl'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {PointerLockControls} from 'three/addons/controls/PointerLockControls.js'
import {createWildPlant,createBiome} from 'flora-brasil'
import {brasilProfiles,brasilBiomas,brasilCommunities,paisagens,paisagensPorGrupo,tiposPaisagem} from 'flora-brasil/brasil'
import {createLowPolyGeometry,createLowPolyField} from 'flora-brasil/lowpoly'
import {createLowPolyNodeMaterial,updateLowPolyNodeMaterial,setLowPolyClimate,prepareLowPolyClimate} from 'flora-brasil/lowpoly/webgpu'
import {criaSom} from './sons.js'

const fundos=import.meta.glob('./fundos/*.webp',{query:'?url',import:'default',eager:true})
const fundoDe=id=>fundos['./fundos/'+id+'.webp']

const nomesGrupo={lavouras:'Lavouras',perenes:'Pomares e culturas perenes',pastoPampa:'Pastagens e Pampa',cerrado:'Cerrado',
  caatinga:'Caatinga',mataAtlantica:'Mata Atlântica',amazonia:'Amazônia',pantanal:'Pantanal',quintal:'Quintal e horta'}
const nomeGrupo=g=>nomesGrupo[g]??g

// Ordem de navegação.
const ordemPaisagens=paisagensPorGrupo().flatMap(g=>g.paisagens)
const ordemEspecies=Object.values(brasilBiomas).flat()
const ordemGrupos=Object.keys(brasilBiomas).filter(g=>brasilBiomas[g].length)
const ondeOcorre=id=>ordemPaisagens.filter(k=>brasilCommunities[k].species.includes(id))
const grupoDe=id=>ordemGrupos.find(g=>brasilBiomas[g].includes(id))

const q=new URLSearchParams(location.search)
const num=(k,padrao,min,max)=>{const v=parseFloat(q.get(k));return Number.isFinite(v)?Math.min(max,Math.max(min,v)):padrao}
const secaDaEstacao={spring:.2,summer:0,peak:0,autumn:.5,winter:1}
const state={
  vista:['paisagem','especie','colecao'].includes(q.get('vista'))?q.get('vista'):'paisagem',
  modo:q.get('modo')==='lowpoly'?'lowpoly':'realista',
  paisagem:paisagens[q.get('paisagem')]?q.get('paisagem'):'cerradoTipico',
  especie:brasilProfiles[q.get('especie')]?q.get('especie'):'ipeAmarelo',
  grupo:brasilBiomas[q.get('grupo')]?q.get('grupo'):'cerrado',
  seca:q.has('seca')?num('seca',0,0,1):secaDaEstacao[q.get('estacao')]??0,
  crescimento:num('crescimento',1,.1,1),vento:num('vento',.5,0,1.5),
  quantidade:num('quantidade',1,.2,2),alcance:num('alcance',40,12,150),
  hora:num('hora',10,0,24),chuva:Math.round(num('chuva',0,0,3))
}
// Endereços antigos (vista=bioma&bioma=..., vista=vitrine).
if(q.get('vista')==='bioma'&&paisagens[q.get('bioma')]){state.vista='paisagem';state.paisagem=q.get('bioma')}
if(q.get('vista')==='vitrine'){state.vista='colecao';state.grupo=grupoDe(state.especie)}

// Estação do motor a partir da seca contínua. Só a seca plena tira as
// lavouras anuais (colhidas); antes disso elas secam no campo.
const estacaoMotor=s=>s>=.97?'winter':s>=.3?'autumn':'peak'
const estacaoLow=s=>s>=.8?'winter':s>=.45?'autumn':'peak'
const nomeSeca=s=>s<.15?'chuvas':s<.4?'fim das chuvas':s<.75?'seca':s<.97?'auge da seca':'seca plena · lavouras colhidas'
const molhado=()=>[0,.35,.75,1][state.chuva]

// Carregamento visível: título, passo e barra.
const $=id=>document.getElementById(id)
const carga=$('carga'),cargaTitulo=$('cargaTitulo'),cargaPasso=$('cargaPasso'),barra=document.querySelector('#barra i')
function progresso(titulo,passo,f){
  carga.classList.remove('fim');carga.hidden=false
  if(titulo)cargaTitulo.textContent=titulo
  cargaPasso.textContent=passo
  barra.style.width=Math.round(f*100)+'%'
}
function fimCarga(){carga.classList.add('fim');setTimeout(()=>{if(carga.classList.contains('fim'))carga.hidden=true},400)}
const quadro=()=>new Promise(r=>requestAnimationFrame(()=>r()))

const renderer=new T.WebGPURenderer({antialias:true,forceWebGL:q.has('gl')})
await renderer.init()
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
document.body.prepend(renderer.domElement)

const scene=new T.Scene()
scene.background=new T.Color(0xb9cdd6)
scene.fog=new T.Fog(0xc9d2c6,60,160)
const camera=new T.PerspectiveCamera(42,1,.08,4000)
const controls=new OrbitControls(camera,renderer.domElement)
// Gancho para os testes automáticos: ?depurar expõe câmera e estado.
if(q.has('depurar'))window.__flora={camera,controls,state}
controls.enableDamping=true
controls.maxPolarAngle=Math.PI*.495
const sky=new T.HemisphereLight(0xe2eeff,0xb59a74,1.25)
const sun=new T.DirectionalLight(0xfff1d6,3.6)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
sun.shadow.bias=-.0003;sun.shadow.normalBias=.02
scene.add(sky,sun,sun.target)

// O chão 3D fica transparente perto do fim do alcance: dali em diante aparece
// o chão pintado do fundo, sem faixa entre os dois.
const groundMat=new T.MeshStandardNodeMaterial({color:0x8d6c47,roughness:1,transparent:true})
const chaoFim=uniform(100),chaoInicio=uniform(60)
groundMat.opacityNode=float(1).sub(smoothstep(chaoInicio,chaoFim,length(positionWorld.xz.sub(cameraPosition.xz))))
const ground=new T.Mesh(new T.PlaneGeometry(6000,6000).rotateX(-Math.PI/2),groundMat)
ground.receiveShadow=true
scene.add(ground)
const corSolo=new T.Color()

// Lâmina d'água para flutuantes (vitória-régia, aguapé, camalote).
const water=new T.Mesh(new T.PlaneGeometry(6000,6000).rotateX(-Math.PI/2),
  new T.MeshStandardMaterial({color:0x3f5f55,roughness:.12,metalness:0,transparent:true,opacity:.82}))
water.position.y=-.01
water.receiveShadow=true
scene.add(water)
function aquatic(ids){
  const wet=ids.some(id=>brasilProfiles[id]?.floating)
  water.visible=wet
  ground.position.y=wet?-.6:0
}

// Fundo pintado: a imagem da paisagem, repetida e espelhada para fechar a
// volta, num cilindro que acompanha a câmera com o horizonte na altura dos olhos.
const HORIZONTE=.83
const COPIAS=4
const panoCanvas=document.createElement('canvas')
const panoTex=new T.CanvasTexture(panoCanvas)
panoTex.colorSpace=T.SRGBColorSpace
panoTex.wrapS=T.RepeatWrapping
const pano=new T.Mesh(new T.CylinderGeometry(1,1,1,160,1,true),
  new T.MeshBasicMaterial({map:panoTex,side:T.BackSide,depthWrite:false,fog:false}))
{const uv=pano.geometry.attributes.uv;for(let k=0;k<uv.count;k++)uv.setX(k,1-uv.getX(k))}
pano.renderOrder=-10
pano.visible=false
pano.frustumCulled=false
scene.add(pano)
let panoAltura=1,raio=220
const fundoBase=new T.Color(0xb9cdd6),neblinaBase=new T.Color(0xc9d2c6),ceuBase=new T.Color(0xe2eeff),saiaBase=new T.Color(0xc9d2c6)
// Saia: continua o fundo para baixo na cor da última linha da pintura. Com a
// câmera alta ou a tela larga, o chão 3D some antes da borda de baixo do
// cilindro, e sem ela aparecia uma faixa da cor do céu entre os dois.
const saia=new T.Mesh(new T.CylinderGeometry(1,1,1,160,1,true),
  new T.MeshBasicMaterial({side:T.BackSide,depthWrite:false,fog:false}))
saia.position.y=-.5-1.5+.002
saia.scale.set(.999,3,.999)
saia.renderOrder=-11
saia.frustumCulled=false
pano.add(saia)
const imagens=new Map()
function carregaImagem(url){
  if(!imagens.has(url))imagens.set(url,new Promise((ok,erro)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=erro;i.src=url}))
  return imagens.get(url)
}
function media(ctx,y,w){
  const d=ctx.getImageData(0,y,w,1).data
  let r=0,g=0,b=0
  for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2]}
  const n=d.length/4
  return new T.Color().setRGB(r/n/255,g/n/255,b/n/255,T.SRGBColorSpace)
}
async function aplicaFundo(id){
  const url=fundoDe(id)
  if(!url){pano.visible=false;fundoBase.set(0xb9cdd6);neblinaBase.set(0xc9d2c6);ceu();return}
  const img=await carregaImagem(url)
  const w=img.width,h=img.height
  if(panoCanvas.dataset.id!==id){
    // Quatro cópias de 90°, alternando com o espelho: a volta fecha sem emenda.
    panoCanvas.width=w*COPIAS;panoCanvas.height=h
    const ctx=panoCanvas.getContext('2d',{willReadFrequently:true})
    for(let k=0;k<COPIAS;k++){
      ctx.save()
      if(k%2){ctx.translate(w*(k+1),0);ctx.scale(-1,1)}else ctx.translate(w*k,0)
      ctx.drawImage(img,0,0);ctx.restore()
    }
    panoCanvas.dataset.id=id
    panoTex.needsUpdate=true
    fundoBase.copy(media(ctx,2,w))
    // Neblina com a cor do chão logo abaixo do horizonte: o terreno 3D
    // some na distância exatamente na cor do fundo pintado.
    neblinaBase.copy(media(ctx,Math.min(h-1,Math.round(h*(HORIZONTE+.02))),w))
    ceuBase.copy(fundoBase).lerp(new T.Color(0xffffff),.55)
    saiaBase.copy(media(ctx,h-2,w))
  }
  panoAltura=2*Math.PI*raio*h/(COPIAS*w)
  pano.scale.set(raio,panoAltura,raio)
  nuvem.topo.value=Math.atan2(panoAltura*HORIZONTE,raio*.97)
  pano.visible=true
  ceu()
}

// Céu noturno: lua e estrelas num domo que segue a câmera.
const ceuNoturno=new T.Group()
const lua=new T.Mesh(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({color:0xf4f1e2,fog:false,transparent:true,depthWrite:false}))
lua.renderOrder=-9
const estrelas=(()=>{
  const n=1400,p=new Float32Array(n*3)
  for(let i=0;i<n;i++){
    const y=.16+.84*Math.random()**.8,a=Math.random()*Math.PI*2,r=Math.sqrt(1-y*y)
    p.set([Math.cos(a)*r,y,Math.sin(a)*r],i*3)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3))
  const pts=new T.Points(g,new T.PointsMaterial({color:0xe9eeff,size:1.5,sizeAttenuation:false,transparent:true,fog:false,depthWrite:false}))
  pts.renderOrder=-9;pts.frustumCulled=false
  return pts
})()
ceuNoturno.add(lua,estrelas)
scene.add(ceuNoturno)

// Nuvens: uma camada plana vista de baixo. A direção do olhar é projetada
// no plano das nuvens, então perto do horizonte elas achatam sozinhas e o
// cilindro (dentro do fundo pintado) emenda sem costura com o teto que fecha
// o céu acima da pintura. Com chuva cobrem tudo; no tempo seco ficam só
// umas nuvens esparsas lá no alto, onde a pintura acaba.
const nuvemTex=(()=>{
  const N=512,c=document.createElement('canvas')
  c.width=c.height=N
  const ctx=c.getContext('2d'),img=ctx.createImageData(N,N)
  // Ruído de valor periódico nas duas direções: a textura repete sem emenda.
  const R=new Float32Array(64*64).map(()=>Math.random())
  const ruido=(x,y,p)=>{
    const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi
    const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy)
    const v=(i,j)=>R[(((xi+i)%p)+p)%p+((((yi+j)%p)+p)%p)*64]
    return (v(0,0)*(1-sx)+v(1,0)*sx)*(1-sy)+(v(0,1)*(1-sx)+v(1,1)*sx)*sy
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    let a=0,f=1,soma=0
    for(let o=0;o<5;o++){const p=4*f;a+=ruido(x/N*p,y/N*p,p)/f;soma+=1/f;f*=2}
    const v=Math.round(a/soma*255),k=(y*N+x)*4
    img.data[k]=img.data[k+1]=img.data[k+2]=v;img.data[k+3]=255
  }
  ctx.putImageData(img,0,0)
  const t=new T.CanvasTexture(c)
  t.wrapS=t.wrapT=T.RepeatWrapping
  return t
})()
const nuvem={cobertura:uniform(0),alto:uniform(.4),topo:uniform(.7),escuro:uniform(0),deriva:uniform(0),
  horizonte:uniform(1-HORIZONTE),cor:uniform(new T.Color(0xffffff)),clarao:uniform(0)}
function materialNuvem(comFaixa){
  const m=new T.MeshBasicNodeMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,fog:false})
  const dir=positionWorld.sub(cameraPosition).normalize()
  const el=dir.y
  const q=dir.xz.div(max(el,.035))
  const vento=vec2(nuvem.deriva.mul(6),nuvem.deriva.mul(1.5))
  const d=texture(nuvemTex,q.mul(.5).add(vento)).r
  const d2=texture(nuvemTex,q.mul(1.3).sub(vento.mul(.7))).r
  const dens=d.mul(.7).add(d2.mul(.3))
  // Ângulo em radianos (aprox.): acima do topo da pintura entra a cobertura
  // de tempo bom; com chuva vale a da chuva em todo o céu.
  const ang=asin(el)
  const cob=max(nuvem.cobertura,nuvem.alto.mul(smoothstep(nuvem.topo.sub(.2),nuvem.topo.add(.05),ang)))
  const limiar=float(1).sub(cob)
  const corpo=smoothstep(limiar.sub(.12),limiar.add(.1),dens).mul(smoothstep(.005,.06,el))
  let alfa=corpo
  if(comFaixa){
    // Faixa de chuva e névoa perto do horizonte, mais forte no temporal.
    const v=uv().y
    const faixa=smoothstep(nuvem.horizonte.sub(.035),nuvem.horizonte.add(.02),v)
      .mul(float(1).sub(smoothstep(nuvem.horizonte.add(.05),nuvem.horizonte.add(.28),v)))
    alfa=max(corpo,faixa.mul(nuvem.cobertura.mul(.85)))
  }
  m.opacityNode=alfa.mul(smoothstep(0,.08,cob))
  // Topo iluminado e base escura; o escuro cresce com a chuva.
  const luz=mix(float(.55),float(1.08),smoothstep(.35,.85,dens)).mul(float(1).sub(nuvem.escuro))
  m.colorNode=nuvem.cor.mul(luz).add(vec3(.75,.8,1).mul(nuvem.clarao.mul(corpo)))
  return m
}
const nuvens=new T.Mesh(pano.geometry,materialNuvem(true))
nuvens.renderOrder=-8
nuvens.frustumCulled=false
nuvens.scale.set(.97,1,.97)
pano.add(nuvens)
// Teto: fecha o cilindro por cima, onde antes só havia a cor lisa do fundo.
const teto=new T.Mesh(new T.CircleGeometry(1,96).rotateX(Math.PI/2).translate(0,.5,0),materialNuvem(false))
teto.renderOrder=-8
teto.frustumCulled=false
teto.scale.set(.97,1,.97)
pano.add(teto)

const lowMaterial=createLowPolyNodeMaterial()
let atual=null,geracao=0

// Hora do dia: o sol nasce às 6 h a leste e se põe às 18 h a oeste. À noite
// a luz principal vira a lua. Chuva cobre o céu, escurece e aproxima a neblina.
const sat=x=>Math.min(1,Math.max(0,x))
const dirLuz=new T.Vector3(.6,1,.4).normalize(),dirLua=new T.Vector3()
const tinta=new T.Color(),tmp=new T.Color()
const C={branco:new T.Color(0xffffff),quente:new T.Color(0xfff1d6),poente:new T.Color(0xff8f4a),noite:new T.Color(0x2a3966),
  luar:new T.Color(0x9db4ff),cinza:new T.Color(0x9aa2a8),chaoNoite:new T.Color(0x1d1a16),chaoDia:new T.Color(0xb59a74),ceuNoite:new T.Color(0x4a5e94)}
let solF=1,luarF=0,relampago=0
function nomeHora(h){
  return h<4.5?'madrugada':h<6.8?'amanhecer':h<11?'manhã':h<13.5?'meio-dia':h<16.8?'tarde':h<18.8?'entardecer':'noite'
}
function ceu(){
  const h=state.hora,th=(h-6)/12*Math.PI,sy=Math.sin(th)
  const mol=molhado()
  solF=sat((sy+.08)/.38)
  luarF=sat((-sy+.02)/.25)
  const crep=sat(1-Math.abs(sy+.02)/.3)
  if(sy>-.06){
    dirLuz.set(Math.cos(th)*.85,Math.max(sy,.05),.42).normalize()
    sun.color.copy(C.quente).lerp(C.poente,crep*.85)
    sun.intensity=3.6*solF*(1-.75*mol)
  }else{
    dirLuz.set(-Math.cos(th)*.85,Math.max(-sy,.12),.3).normalize()
    sun.color.copy(C.luar)
    sun.intensity=1.1*luarF*(1-.75*mol)
  }
  dirLua.set(-Math.cos(th)*.85,-sy,.3).normalize()
  sky.intensity=(.34+.91*solF)*(1-.28*mol)
  sky.color.copy(C.ceuNoite).lerp(ceuBase,solF).lerp(C.cinza,mol*.5)
  sky.groundColor.copy(C.chaoNoite).lerp(C.chaoDia,solF)
  // Tinta do fundo, da neblina e do céu: noite azul, poente laranja, chuva cinza.
  tinta.copy(C.noite).lerp(C.branco,solF)
  tinta.lerp(tmp.copy(C.poente).multiplyScalar(1.15),crep*.42*sat(solF*3))
  tinta.lerp(C.cinza,mol*.45).multiplyScalar(1-.32*mol)
  pano.material.color.copy(tinta)
  saia.material.color.copy(saiaBase).multiply(tinta)
  nuvem.cobertura.value=[0,.62,.86,1][state.chuva]
  nuvem.escuro.value=[0,.12,.32,.5][state.chuva]
  nuvem.alto.value=.4*(.35+.65*solF)
  nuvem.cor.value.copy(C.cinza).lerp(C.branco,.45).multiply(tinta).multiplyScalar(.5+.5*solF)
  scene.background.copy(fundoBase).multiply(tinta)
  scene.fog.color.copy(neblinaBase).multiply(tinta)
  estrelas.material.opacity=luarF*(1-mol)*.9
  estrelas.visible=estrelas.material.opacity>.01
  lua.material.opacity=sat(luarF*1.4)*(1-mol*.85)
  lua.visible=lua.material.opacity>.01&&dirLua.y>.05
  chuvaMat.color.setRGB(.7,.76,.82).multiplyScalar(.3+.7*solF)
  $('ceuNome').textContent=nomeHora(h)
}

// Sombra: caixa em volta da câmera na paisagem; em volta das plantas nas outras vistas.
let sombraR=30
function caixaSombra(r){
  sombraR=r
  Object.assign(sun.shadow.camera,{left:-r,right:r,bottom:-r,top:r,near:.5,far:Math.max(200,r*6)})
  sun.shadow.camera.updateProjectionMatrix()
}
function posicionaLuz(){
  const segue=state.vista==='paisagem'||explorando
  const passo=sombraR/128
  const x=segue?Math.round(camera.position.x/passo)*passo:0,z=segue?Math.round(camera.position.z/passo)*passo:0
  sun.target.position.set(x,0,z)
  sun.position.copy(sun.target.position).addScaledVector(dirLuz,Math.max(80,sombraR*3))
  sun.target.updateMatrixWorld()
}

let enquadramento=null
// Distância para caber largura e altura no campo de visão, com folga para o rodapé.
function frame(height,width=height){
  const t=Math.tan(T.MathUtils.degToRad(camera.fov/2))
  const d=Math.max(width*.62/(t*camera.aspect),height*1.05/t)+1
  const alvo=new T.Vector3(0,height*.42,0)
  const dir=new T.Vector3(.42,.16,.89).normalize()
  enquadramento={pos:alvo.clone().addScaledVector(dir,d),alvo}
  caixaSombra(Math.max(height,width)*.7+2)
  return d
}
function recentra(){
  if(!enquadramento||explorando)return
  camera.position.copy(enquadramento.pos);controls.target.copy(enquadramento.alvo);controls.update()
}

function descarta(c){
  if(!c)return
  for(const f of c.fields)f.dispose()
  c.grupo.removeFromParent()
}

// Contexto (chão e fundo) de cada vista.
function contexto(){
  if(state.vista==='paisagem')return state.paisagem
  if(state.vista==='especie'){
    const onde=ondeOcorre(state.especie)
    return onde.includes(state.paisagem)?state.paisagem:onde[0]??state.paisagem
  }
  return ondeOcorre(brasilBiomas[state.grupo][0])[0]??state.paisagem
}

// Neblina: o alcance escolhido vira a borda visível; além dele tudo some na
// cor do horizonte pintado. Na espécie e na coleção ele conta a partir das plantas.
function neblina(){
  const k=[1,.82,.62,.45][state.chuva]
  const foco=explorando?0:atual?.foco??0
  scene.fog.near=foco+state.alcance*.22*k
  scene.fog.far=foco+state.alcance*k
  // O chão some no alcance cheio, mesmo com a neblina curta da chuva: além
  // da neblina ele já tem a cor dela, e o fundo de baixo não vaza.
  const longe=foco+state.alcance
  chaoInicio.value=longe*.78
  chaoFim.value=longe*1.05
}

// Campo low poly de uma paisagem: o alcance vira o tamanho do campo.
// A clareira da câmera vale para os dois estilos: sem ela, no low poly a
// câmera nascia dentro das copas (pomar, cafezal sombreado).
let clareiraAtual=null
function campoLow(ctx){
  return createLowPolyField({biome:ctx,extent:Math.min(state.alcance,90),seed:9,material:lowMaterial,densityAt:clareiraAtual??undefined,
    growth:state.crescimento,season:estacaoLow(state.seca),density:state.quantidade,maxInstances:60000,prepare:prepareLowPolyClimate})
}
// Exemplar low poly avulso (espécie e coleção): troca a geometria em cache.
function malhaLow(id,variant){
  const m=new T.Mesh(prepareLowPolyClimate(createLowPolyGeometry(id,{variant,growth:state.crescimento,season:estacaoLow(state.seca)})),lowMaterial)
  m.userData.lowpoly={id,variant};m.castShadow=m.receiveShadow=true
  return m
}
function trocaLow(m){
  const {id,variant}=m.userData.lowpoly
  m.geometry=prepareLowPolyClimate(createLowPolyGeometry(id,{variant,growth:Math.round(state.crescimento*50)/50,season:estacaoLow(state.seca)}))
}

async function build(){
  const minha=++geracao
  const viva=()=>minha===geracao
  const real=state.modo==='realista'
  const ctx=contexto()
  state.paisagem=ctx
  ficha()
  salvaURL()
  const titulo=state.vista==='paisagem'?paisagens[ctx].nome:state.vista==='especie'?brasilProfiles[state.especie].label:nomeGrupo(state.grupo)
  progresso(titulo,'Gerando a vegetação',.05)
  await quadro()
  if(!viva())return

  const fields=[],lowMeshes=[],maturidade=new Map()
  const opts={season:estacaoMotor(state.seca),growth:state.crescimento,castShadow:true,lod:'fog'}
  let foco=0
  corSolo.set(paisagens[ctx]?.solo?.cor??0x8d6c47)
  const novo=new T.Group()
  if(state.vista==='paisagem'){
    const c=brasilCommunities[ctx]
    aquatic(c.species)
    const pitch=Math.max(...c.species.map(id=>brasilProfiles[id].rowSpacing))
    const area=Math.max(8,Math.min(60,Math.max(c.height*3,pitch*2.2)))
    const tall=Math.max(...c.species.map(id=>brasilProfiles[id].height))
    // Câmera numa clareira, dentro do alcance: nas matas altas ela fica baixa
    // e olha para cima; nos campos, um pouco acima do capim.
    const D=Math.min(area*1.3+tall*.6,state.alcance*.55)
    enquadramento={pos:new T.Vector3(D*.3,T.MathUtils.clamp(tall*.3,1.8,12),D),
      alvo:new T.Vector3(-D*.08,Math.min(tall*.35,6),0)}
    // Clareira onde a câmera começa: a vegetação vai em volta e some na neblina.
    const cx=enquadramento.pos.x,cz=enquadramento.pos.z,r0=T.MathUtils.clamp(tall*.45,3,D*.45)
    const clareira=(x,z)=>{const d=Math.hypot(x-cx,z-cz);return Math.min(1,Math.max(0,(d-r0)/(r0*.8+2)))}
    clareiraAtual=clareira
    // O campo realista vai bem além do alcance máximo: as plantas são
    // plantadas em tiles em volta da câmera, até a distância escolhida.
    const f=real?createBiome({biome:ctx,extent:170,seed:9,distance:state.alcance,density:state.quantidade,densityAt:clareira,...opts}):campoLow(ctx)
    novo.add(f.group);fields.push(f)
    if(real)maturidade.set(f,c.maturity??.46)
    caixaSombra(Math.min(50,Math.max(20,state.alcance*.8)))
  }else if(state.vista==='especie'){
    const p=brasilProfiles[state.especie]
    aquatic([state.especie])
    const height=p.height,gap=Math.max(p.spacing,height*.55)
    if(real){
      const f=createWildPlant({species:state.especie,extent:Math.max(4,height),distance:4000,seed:3,
        roots:[0,1,2].map(v=>({x:(v-1)*gap,z:v===1?0:-height*.25,yaw:v*1.7,scale:1,variant:v})),...opts})
      novo.add(f.group);fields.push(f);maturidade.set(f,p.harvest?.79:.46)
    }else for(const v of [0,1,2]){
      const m=malhaLow(state.especie,v)
      m.position.set((v-1)*gap,0,v===1?0:-height*.25);m.rotation.y=v*1.7
      novo.add(m);lowMeshes.push(m)
    }
    foco=frame(height,Math.max(height*.8,gap*2))
  }else{
    const ids=[...brasilBiomas[state.grupo]].sort((a,b)=>brasilProfiles[a].height-brasilProfiles[b].height)
    aquatic([])
    const gap=ids.map(id=>{const p=brasilProfiles[id];return Math.max(1.2,p.height*.6,(p.spacing??0)*1.1)})
    let x=0
    const xs=gap.map(g=>{const c=x+g/2;x+=g;return c})
    for(const [i,id] of ids.entries()){
      const px=xs[i]-x/2
      if(real){
        const f=createWildPlant({species:id,extent:Math.max(4,x),distance:4000,seed:5,
          roots:[{x:px,z:0,yaw:.6,scale:1,variant:0}],...opts})
        novo.add(f.group);fields.push(f);maturidade.set(f,brasilProfiles[id].harvest?.79:.46)
      }else{
        const m=malhaLow(id,0)
        m.position.x=px;m.rotation.y=.6
        novo.add(m);lowMeshes.push(m)
      }
    }
    foco=frame(Math.max(...ids.map(id=>brasilProfiles[id].height)),x)
  }
  if(!viva()){for(const f of fields)f.dispose();return}

  // Troca a cena: sai a anterior, entram chão, fundo e câmera novos.
  descarta(atual)
  atual={fields,lowMeshes,grupo:novo,maturidade,foco}
  raio=Math.max(220,foco*2.2)
  clima()
  neblina()
  progresso(null,'Pintando o horizonte',.12)
  await aplicaFundo(ctx)
  if(!viva())return
  if(explorando)saiExplorar()
  recentra()
  segueCamera()
  scene.add(novo)
  // O WeedsJS cria as malhas de cada nível de detalhe no primeiro update.
  for(const f of fields)if(!f.meshes)f.update(camera,tempo,state.vento)

  // Plantas entram aos poucos: as maiores primeiro. Cada malha só aparece
  // depois que o shader dela compila, então a tela não trava.
  const malhas=[]
  novo.traverse(o=>{if(o.isMesh)malhas.push(o)})
  for(const m of malhas){m.userData.pai=m.parent;m.removeFromParent()}
  const porte=m=>{const g=m.geometry;if(!g.boundingSphere)g.computeBoundingSphere();return g.boundingSphere?.radius??0}
  malhas.sort((a,b)=>porte(b)-porte(a))
  let n=0
  for(const m of malhas){
    progresso(null,'Plantando · '+(++n)+' de '+malhas.length,.15+.85*n/malhas.length)
    try{await renderer.compileAsync(m,camera,scene)}catch(e){console.warn(e)}
    if(!viva())return
    m.userData.pai.add(m)
    await quadro()
    if(!viva())return
  }
  fimCarga()
  document.body.dataset.pronto='1'
}

// Ajustes em tempo real: nada aqui reconstrói a cena nem compila shader.
function clima(){
  const s=state.seca,mol=molhado()
  groundMat.color.copy(corSolo).multiplyScalar(1-.34*mol)
  groundMat.roughness=1-.45*mol
  setLowPolyClimate(lowMaterial,{dryness:s,wetness:mol})
  if(!atual)return
  const season=estacaoMotor(s)
  for(const f of atual.fields){
    if(f.meshes){f.setSeason(estacaoLow(s));continue}
    const base=atual.maturidade.get(f)??.46
    // A seca amadurece e cura as plantas: o milho seca de pé, o café fica
    // vermelho, o capim vira palha. A chuva molha e alivia o estresse.
    f.setConditions({season,dryness:s,drought:s*.72*(1-mol*.5),maturity:base+(.97-base)*s,wetness:mol})
  }
  for(const m of atual.lowMeshes)trocaLow(m)
}
function crescimento(){
  if(!atual)return
  for(const f of atual.fields)f.setGrowth(state.crescimento)
  for(const m of atual.lowMeshes)trocaLow(m)
}
// Quantidade e distância replantam os tiles; vão no máximo a cada 120 ms.
let cenaPendente=false,ultimaCena=0
function cena(){
  neblina()
  if(!atual||state.vista!=='paisagem')return
  if(state.modo==='realista'){
    for(const f of atual.fields){f.setDensity?.(state.quantidade);f.setDistance?.(state.alcance)}
    caixaSombra(Math.min(50,Math.max(20,state.alcance*.8)))
  }else{
    const velho=atual.fields[0],novo=campoLow(state.paisagem)
    atual.grupo.add(novo.group);velho.dispose();atual.fields[0]=novo
  }
}

// Chuva: riscos que caem numa caixa em volta da câmera, inclinados pelo vento.
const GOTAS=9000
const gotaP=new Float32Array(GOTAS*6),gota=new Float32Array(GOTAS*3)
const chuvaGeo=new T.BufferGeometry()
const chuvaAttr=new T.BufferAttribute(gotaP,3).setUsage(T.DynamicDrawUsage)
chuvaGeo.setAttribute('position',chuvaAttr)
const chuvaMat=new T.LineBasicMaterial({color:0xb8c6d2,transparent:true,opacity:.4,depthWrite:false})
const chuvaLinhas=new T.LineSegments(chuvaGeo,chuvaMat)
chuvaLinhas.frustumCulled=false;chuvaLinhas.visible=false
scene.add(chuvaLinhas)
const niveis=[null,{n:1500,len:.16,vel:3.6,op:.26},{n:4800,len:.5,vel:8.5,op:.34},{n:9000,len:.85,vel:12.5,op:.44}]
const CAIXA=18
function semeiaChuva(){
  const c=camera.position
  for(let i=0;i<GOTAS;i++){
    gota[i*3]=c.x+(Math.random()-.5)*2*CAIXA
    gota[i*3+1]=Math.max(0,c.y-10)+Math.random()*24
    gota[i*3+2]=c.z+(Math.random()-.5)*2*CAIXA
  }
}
semeiaChuva()
function chove(dt){
  const nv=niveis[state.chuva]
  chuvaLinhas.visible=!!nv
  if(!nv)return
  chuvaMat.opacity=nv.op
  const c=camera.position,piso=Math.max(0,c.y-10),teto=Math.max(14,c.y+14)
  const forca=(state.vento+state.chuva*.25)*2.2
  const vx=.93*forca,vz=.36*forca,incl=nv.len/nv.vel
  for(let i=0;i<nv.n;i++){
    let x=gota[i*3],y=gota[i*3+1],z=gota[i*3+2]
    y-=nv.vel*dt*(.85+.3*((i*7919)%13)/13);x+=vx*dt;z+=vz*dt
    if(y<piso||y>teto+2||Math.abs(x-c.x)>CAIXA||Math.abs(z-c.z)>CAIXA){
      x=c.x+(Math.random()-.5)*2*CAIXA;z=c.z+(Math.random()-.5)*2*CAIXA;y=teto-Math.random()*3
    }
    gota[i*3]=x;gota[i*3+1]=y;gota[i*3+2]=z
    const k=i*6
    gotaP[k]=x;gotaP[k+1]=y;gotaP[k+2]=z
    gotaP[k+3]=x-vx*incl;gotaP[k+4]=y+nv.len;gotaP[k+5]=z-vz*incl
  }
  chuvaGeo.setDrawRange(0,nv.n*2)
  chuvaAttr.clearUpdateRanges();chuvaAttr.addUpdateRange(0,nv.n*6)
  chuvaAttr.needsUpdate=true
}
// Relâmpagos só no temporal: um clarão curto a cada 6 a 16 s.
let proximoRaio=8
function trovoada(dt){
  relampago=Math.max(0,relampago-dt*5)
  if(state.chuva===3){
    proximoRaio-=dt
    if(proximoRaio<=0){relampago=1;proximoRaio=6+Math.random()*10;som.relampago()}
  }
  $('flash').style.opacity=(relampago*relampago*.22).toFixed(3)
  nuvem.clarao.value=relampago*relampago*.9
  if(!pausado)nuvem.deriva.value=(nuvem.deriva.value+dt*.0025*(.4+state.vento+state.chuva*.3))%1
}

// Explorar em primeira pessoa (WASD), com o mouse preso na tela.
const andar=new PointerLockControls(camera,document.body)
andar.pointerSpeed=.8
let explorando=false
const teclas=new Set(),vel=new T.Vector3()
const ALTURA_OLHOS=1.65
function entraExplorar(){
  if(explorando||!atual)return
  explorando=true
  document.body.dataset.explorar=''
  controls.enabled=false
  const alvo=controls.target.clone(),pos=camera.position.clone().lerp(alvo,.4)
  const chao=ground.position.y>-.1?0:-.6
  pos.y=Math.max(chao,0)+ALTURA_OLHOS
  camera.position.copy(pos)
  camera.lookAt(alvo.x,pos.y,alvo.z)
  vel.set(0,0,0)
  andar.lock()
  neblina()
  if(!som.ligado&&!somRecusado)ligaSom(true,true)
}
function saiExplorar(){
  if(!explorando)return
  explorando=false
  if(somAuto)ligaSom(false)
  delete document.body.dataset.explorar
  teclas.clear()
  if(andar.isLocked)andar.unlock()
  const dir=new T.Vector3();camera.getWorldDirection(dir)
  controls.target.copy(camera.position).addScaledVector(dir,6)
  controls.enabled=true
  controls.update()
  neblina()
}
andar.addEventListener('unlock',saiExplorar)
const movimento={KeyW:'f',ArrowUp:'f',KeyS:'t',ArrowDown:'t',KeyA:'e',ArrowLeft:'e',KeyD:'d',ArrowRight:'d',
  Space:'s',KeyC:'b',ControlLeft:'b',ShiftLeft:'r',ShiftRight:'r'}
function anda(dt){
  const corre=teclas.has('r'),v=corre?7.5:2.6
  const frente=(teclas.has('f')?1:0)-(teclas.has('t')?1:0)
  const lado=(teclas.has('d')?1:0)-(teclas.has('e')?1:0)
  const sobe=(teclas.has('s')?1:0)-(teclas.has('b')?1:0)
  const k=Math.min(1,dt*9)
  vel.x+=(lado*v-vel.x)*k;vel.z+=(frente*v-vel.z)*k;vel.y+=(sobe*v*.8-vel.y)*k
  const x0=camera.position.x,z0=camera.position.z
  andar.moveForward(vel.z*dt);andar.moveRight(vel.x*dt)
  camera.position.y=Math.max(ground.position.y+.4,camera.position.y+vel.y*dt)
  if(camera.position.y<ground.position.y+2.6){
    const onde=contexto()
    som.anda(Math.hypot(camera.position.x-x0,camera.position.z-z0),corre,
      som.superficie({grupo:paisagens[onde]?.grupo,seca:state.seca,agua:water.visible}))
  }
}
const contato={x:0,y:0,z:0,strength:1,radius:.6}

// Texto do rodapé e lista do seletor.
const kicker=$('kicker'),tituloEl=$('titulo'),cientifico=$('cientifico'),descricao=$('descricao'),links=$('links'),fichas=$('fichas'),lista=$('lista')
const dois=n=>String(n).padStart(2,'0')
const hex=n=>'#'+((n??0x8fae44)>>>0).toString(16).padStart(6,'0')
function link(texto,acao,{atual:marcado=false,cor}={}){
  const a=document.createElement('a');a.href='#'
  const bola=document.createElement('i');if(cor)a.style.setProperty('--c',cor)
  a.append(bola,texto)
  if(marcado)a.setAttribute('aria-current','true')
  a.onclick=e=>{e.preventDefault();acao()};return a
}
function rotulo(t){const s=document.createElement('span');s.className='rotulo';s.textContent=t;return s}
function poeFichas(lista){fichas.replaceChildren(...lista.filter(Boolean).map(t=>{const s=document.createElement('span');s.textContent=t;return s}))}
function formaDeVida(p){
  if(p.floating)return 'aquática flutuante'
  if(p.woody)return p.height>=5?'árvore':'arbusto'
  return p.annual?'erva anual':'erva perene'
}
function folhasNaSeca(p){
  if(!p.woody)return p.annual?'anual: seca e é colhida':null
  if(p.dryLeaves!=null)return 'perde parte das folhas na seca'
  return p.evergreen===false?'perde as folhas na seca':'sempre verde'
}
const metros=h=>(h<1?Math.round(h*100)+' cm':h.toLocaleString('pt-BR',{maximumFractionDigits:1})+' m')
function ficha(){
  links.replaceChildren()
  if(state.vista==='paisagem'){
    const k=state.paisagem,p=paisagens[k],c=brasilCommunities[k]
    kicker.textContent=tiposPaisagem[p.tipo]+' · '+paisagensPorGrupo().find(g=>g.id===p.grupo).nome+' · '+dois(ordemPaisagens.indexOf(k)+1)+' / '+ordemPaisagens.length
    tituloEl.textContent=p.nome;cientifico.textContent='';descricao.textContent=p.descricao
    poeFichas([p.tipo==='natural'?'bioma natural':'paisagem cultivada',p.solo&&'solo: '+p.solo.nome,c.species.length+(c.species.length===1?' espécie':' espécies')])
    links.append(rotulo('Espécies'),...c.species.map(id=>link(brasilProfiles[id].label,()=>{state.especie=id;state.vista='especie';sincroniza();build()},{cor:hex(brasilProfiles[id].green)})))
  }else if(state.vista==='especie'){
    const id=state.especie,p=brasilProfiles[id]
    kicker.textContent='Espécie · '+nomeGrupo(grupoDe(id))+' · '+dois(ordemEspecies.indexOf(id)+1)+' / '+ordemEspecies.length
    tituloEl.textContent=p.label;cientifico.textContent=p.scientificName??''
    descricao.textContent='Três exemplares vistos em: '+paisagens[state.paisagem].nome+'.'
    poeFichas([formaDeVida(p),'até '+metros(p.height),folhasNaSeca(p),p.dryBloom&&'floresce no fim da seca'])
    links.append(rotulo('Aparece em'),...ondeOcorre(id).map(k=>link(paisagens[k].nome,()=>{state.paisagem=k;state.vista='paisagem';sincroniza();build()},
      {atual:k===state.paisagem,cor:hex(paisagens[k].solo?.cor)})))
  }else{
    const ids=brasilBiomas[state.grupo]
    kicker.textContent='Coleção · '+dois(ordemGrupos.indexOf(state.grupo)+1)+' / '+ordemGrupos.length
    tituloEl.textContent=nomeGrupo(state.grupo);cientifico.textContent=''
    descricao.textContent='Todas as espécies do grupo lado a lado, da menor para a maior, em escala real. Use Explorar para andar entre elas.'
    poeFichas([ids.length+' espécies','a maior: '+metros(Math.max(...ids.map(id=>brasilProfiles[id].height)))])
    links.append(rotulo('Ver uma'),...ids.map(id=>link(brasilProfiles[id].label,()=>{state.especie=id;state.vista='especie';sincroniza();build()},{cor:hex(brasilProfiles[id].green)})))
  }
  const naPaisagem=state.vista==='paisagem'
  $('campoQuantidade').setAttribute('aria-disabled',String(!naPaisagem))
  $('quantidade').disabled=!naPaisagem
  $('cenaNota').textContent=naPaisagem?'em volta da câmera':state.vista==='especie'?'três exemplares':'lado a lado'
  montaLista()
}
let listaDe=null
function montaLista(){
  const chave=state.vista
  if(listaDe!==chave){
    lista.replaceChildren()
    if(chave==='paisagem'){
      for(const tipo of Object.keys(tiposPaisagem))for(const g of paisagensPorGrupo().filter(g=>g.tipo===tipo)){
        const og=document.createElement('optgroup');og.label=(tipo==='natural'?'Natural · ':'Cultivada · ')+g.nome
        for(const k of g.paisagens)og.append(new Option(paisagens[k].nome,k))
        lista.append(og)
      }
    }else if(chave==='especie'){
      for(const g of ordemGrupos){
        const og=document.createElement('optgroup');og.label=nomeGrupo(g)
        for(const id of brasilBiomas[g])og.append(new Option(brasilProfiles[id].label,id))
        lista.append(og)
      }
    }else for(const g of ordemGrupos)lista.append(new Option(nomeGrupo(g)+' ('+brasilBiomas[g].length+')',g))
    listaDe=chave
  }
  lista.value=chave==='paisagem'?state.paisagem:chave==='especie'?state.especie:state.grupo
}
function passo(d){
  const [arr,key]=state.vista==='paisagem'?[ordemPaisagens,'paisagem']:state.vista==='especie'?[ordemEspecies,'especie']:[ordemGrupos,'grupo']
  state[key]=arr[(arr.indexOf(state[key])+d+arr.length)%arr.length]
  build()
}
lista.onchange=()=>{
  const key=state.vista==='paisagem'?'paisagem':state.vista==='especie'?'especie':'grupo'
  state[key]=lista.value;build()
}
$('anterior').onclick=()=>passo(-1)
$('proximo').onclick=()=>passo(1)

let salvaPendente=0
function salvaURL(){
  clearTimeout(salvaPendente)
  salvaPendente=setTimeout(()=>{
    const p=new URLSearchParams({vista:state.vista,modo:state.modo})
    if(state.vista==='paisagem')p.set('paisagem',state.paisagem)
    if(state.vista==='especie'){p.set('especie',state.especie);p.set('paisagem',state.paisagem)}
    if(state.vista==='colecao')p.set('grupo',state.grupo)
    if(state.seca)p.set('seca',state.seca)
    if(state.crescimento!==1)p.set('crescimento',state.crescimento)
    if(state.quantidade!==1)p.set('quantidade',state.quantidade)
    if(state.alcance!==40)p.set('alcance',state.alcance)
    if(state.hora!==10)p.set('hora',state.hora)
    if(state.chuva)p.set('chuva',state.chuva)
    if(q.has('gl'))p.set('gl','')
    history.replaceState(null,'','?'+p)
  },250)
}

// Botões de alternância.
function sincroniza(){
  for(const [box,key] of [['vista','vista'],['modo','modo'],['chuva','chuva']])
    for(const b of $(box).querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.v===String(state[key]))
}
for(const [box,key] of [['vista','vista'],['modo','modo']]){
  $(box).addEventListener('click',e=>{
    const v=e.target.closest('button')?.dataset.v
    if(!v||state[key]===v)return
    trocaChave(key,v)
  })
}
function trocaChave(key,v){
  state[key]=v
  if(key==='vista'&&v==='colecao')state.grupo=grupoDe(state.especie)
  sincroniza();build()
}
$('chuva').addEventListener('click',e=>{
  const v=e.target.closest('button')?.dataset.v
  if(v==null)return
  const antes=state.chuva
  state.chuva=+v
  if(!antes&&state.chuva)semeiaChuva()
  proximoRaio=2+Math.random()*4
  sincroniza();clima();ceu();neblina();salvaURL()
})

// Controles deslizantes: todos agem enquanto se arrasta.
const hm=h=>dois(Math.floor(h)%24)+':'+dois(Math.round((h%1)*60))
const deslizantes={
  hora:{mostra:v=>hm(v),aplica:()=>ceu()},
  seca:{mostra:v=>Math.round(v*100)+'%',aplica:()=>{clima();$('secaNome').textContent=nomeSeca(state.seca)}},
  vento:{mostra:v=>Math.round(v/1.5*100)+'%',aplica:()=>{}},
  quantidade:{mostra:v=>Math.round(v*100)+'%',aplica:()=>{cenaPendente=true}},
  alcance:{mostra:v=>v+' m',aplica:()=>{neblina();cenaPendente=true}},
  crescimento:{mostra:v=>Math.round(v*100)+'%',aplica:()=>crescimento()}
}
for(const [nome,d] of Object.entries(deslizantes)){
  const el=$(nome),out=$(nome+'V')
  el.value=state[nome];out.value=d.mostra(state[nome])
  el.addEventListener('input',()=>{
    state[nome]=+el.value;out.value=d.mostra(state[nome])
    d.aplica();salvaURL()
  })
}
$('secaNome').textContent=nomeSeca(state.seca)
function mudaHora(d){
  state.hora=(state.hora+d+24)%24
  $('hora').value=state.hora;$('horaV').value=hm(state.hora);ceu();salvaURL()
}

let pausado=false,tempo=0
// Som: desligado de início; liga sozinho ao explorar, a não ser que a pessoa
// o tenha desligado. O que liga sozinho desliga sozinho ao sair.
const som=criaSom()
let somAuto=false,somRecusado=false
const AGUA=/igapo|varzea|vereda|baia|brejo|banhado|arrozal/i
function ligaSom(v,auto=false){
  som.liga(v)
  somAuto=v&&auto
  for(const id of ['som','ligaSom'])$(id).setAttribute('aria-pressed',String(v))
  $('ligaSomV').textContent=v?'ligados':'desligados'
}
function alternaSom(){somRecusado=som.ligado;ligaSom(!som.ligado)}
$('som').onclick=alternaSom
$('ligaSom').onclick=alternaSom
$('volume').oninput=e=>{som.setVolume(+e.target.value);$('volumeV').textContent=Math.round(e.target.value*100)+'%'}
for(const b of $('musica').querySelectorAll('button'))b.onclick=()=>{
  for(const o of $('musica').querySelectorAll('button'))o.setAttribute('aria-pressed',String(o===b))
  som.tocaMusica(b.dataset.v||null)
}
function ouveCena(dt){
  const onde=contexto()
  som.atualiza(dt,{grupo:paisagens[onde]?.grupo,dia:solF,noite:luarF,chuva:state.chuva,vento:state.vento,
    agua:water.visible||AGUA.test(onde)})
}

function pausa(){
  pausado=!pausado
  const b=$('pausa');b.setAttribute('aria-pressed',String(pausado));b.setAttribute('aria-label',pausado?'Continuar':'Pausar')
  b.innerHTML=pausado?'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l12-7z"/></svg>':
    '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'
}
$('pausa').onclick=pausa
$('recentrar').onclick=recentra
$('explorar').onclick=entraExplorar
$('abreAmbiente').onclick=()=>{
  const a=$('ambiente').classList.toggle('aberto')
  $('abreAmbiente').setAttribute('aria-expanded',String(a));$('abreAmbiente').setAttribute('aria-pressed',String(a))
}
// Janelinhas de atalhos e créditos.
for(const [botao,pop] of [['atalhos','popAtalhos'],['creditos','popCreditos']]){
  $(botao).onclick=e=>{
    e.stopPropagation()
    const abrir=$(pop).hidden
    for(const p of ['popAtalhos','popCreditos'])$(p).hidden=true
    for(const b of ['atalhos','creditos'])$(b).setAttribute('aria-expanded','false')
    $(pop).hidden=!abrir;$(botao).setAttribute('aria-expanded',String(abrir))
  }
}
addEventListener('click',e=>{
  if(e.target.closest('.pop'))return
  for(const p of ['popAtalhos','popCreditos'])$(p).hidden=true
})
let foto=false
$('foto').onclick=()=>{foto=true}

addEventListener('keydown',e=>{
  if(explorando){
    const m=movimento[e.code]
    if(m){teclas.add(m);e.preventDefault()}
    return
  }
  if(e.target.closest('select,input,textarea')||e.ctrlKey||e.metaKey||e.altKey)return
  const k=e.key.toLowerCase()
  if(e.key==='ArrowLeft')passo(-1)
  else if(e.key==='ArrowRight')passo(1)
  else if(k==='1'||k==='2'||k==='3')trocaChave('vista',['paisagem','especie','colecao'][+k-1])
  else if(k==='m')trocaChave('modo',state.modo==='realista'?'lowpoly':'realista')
  else if(k==='e')entraExplorar()
  else if(k==='r')recentra()
  else if(k==='p')pausa()
  else if(k==='o')alternaSom()
  else if(k==='[')mudaHora(-1)
  else if(k===']')mudaHora(1)
  else if(k==='?'){$('atalhos').click()}
  else if(k==='escape'){for(const p of ['popAtalhos','popCreditos'])$(p).hidden=true}
})
addEventListener('keyup',e=>{const m=movimento[e.code];if(m)teclas.delete(m)})
addEventListener('blur',()=>teclas.clear())
// A dica some depois do primeiro arraste.
renderer.domElement.addEventListener('pointerdown',()=>{$('dica').style.opacity=.35},{once:true})

function segueCamera(){
  const c=camera.position
  if(pano.visible)pano.position.set(c.x,c.y+panoAltura*(HORIZONTE-.5),c.z)
  ceuNoturno.position.copy(c)
  const r=raio*.8
  ceuNoturno.scale.setScalar(1)
  estrelas.scale.setScalar(r*.98)
  lua.position.copy(dirLua).multiplyScalar(r*.9)
  lua.scale.setScalar(r*.028)
  lua.lookAt(c)
}

function resize(){
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
addEventListener('resize',resize)
resize()
sincroniza()
ceu()
progresso('Flora Brasil','Compilando o renderizador',.02)
build()

const estado=$('estado')
let frames=0,last=performance.now(),antes=performance.now()
renderer.setAnimationLoop(t=>{
  const dt=Math.min(.1,(t-antes)/1000);antes=t
  if(!pausado)tempo+=dt
  if(explorando)anda(dt)
  else controls.update()
  if(cenaPendente&&t-ultimaCena>120){cenaPendente=false;ultimaCena=t;cena();salvaURL()}
  segueCamera()
  posicionaLuz()
  trovoada(dt)
  ouveCena(dt)
  chove(pausado?0:dt)
  const vento=state.vento+state.chuva*.18
  let toque=null
  if(explorando&&camera.position.y<3){
    contato.x=camera.position.x;contato.z=camera.position.z;contato.y=ground.position.y
    toque=contato
  }
  if(atual)for(const f of atual.fields){
    if(f.meshes)f.update(tempo,vento)
    else f.update(camera,tempo,vento,toque)
  }
  updateLowPolyNodeMaterial(lowMaterial,tempo,vento)
  const ceuAntes=sky.intensity
  if(relampago>0)sky.intensity=ceuAntes+relampago*relampago*3
  renderer.render(scene,camera)
  sky.intensity=ceuAntes
  if(foto){
    foto=false
    const a=document.createElement('a')
    a.href=renderer.domElement.toDataURL('image/png')
    a.download='flora-brasil-'+(state.vista==='paisagem'?state.paisagem:state.vista==='especie'?state.especie:state.grupo)+'.png'
    a.click()
  }
  frames++
  if(t-last>1000){
    estado.textContent=(renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2')+' · '+frames+' fps · '+
      Math.round(renderer.info.render.triangles/1000).toLocaleString('pt-BR')+' mil triângulos'
    frames=0;last=t
  }
})
window.flora={state,build,ceu,clima,cena,crescimento,get atual(){return atual},scene}
