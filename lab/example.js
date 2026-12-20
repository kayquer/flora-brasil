import {cropSets,families} from './crop-sets.js'
// Independent host. No lab assets, controls, terrain or lighting helpers.
import * as T from 'three/webgpu'
import {positionLocal} from 'three/tsl'
import {createGrass,createCrop,createHopYard,createWildflowers,cropProfiles,createBiome,createVineyard,biomeProfiles,arableProfiles,plantCatalog,vineyardProfile} from 'flora-brasil'

const query=new URLSearchParams(location.search)
const renderer=new T.WebGPURenderer({antialias:true,forceWebGL:query.has('gl'),trackTimestamp:query.has('bench')})
await renderer.init()
document.body.append(renderer.domElement)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene()
scene.background=new T.Color(0xccdee5)
const camera=new T.PerspectiveCamera(42,1,.04,70)
const rig=new T.Group()
scene.add(rig)
rig.add(camera)
rig.position.set(1.7,.1,-.8)

const plot=new T.Group()
plot.position.copy(rig.position)
plot.rotation.y=.18
scene.add(plot)
const heightAt=(x,z)=>.16*Math.sin(.84*x+.53*z)+.045*z
const ground=new T.PlaneGeometry(12,12,100,100).rotateX(-Math.PI/2)
const pos=ground.attributes.position
for(let i=0;i<pos.count;i++)pos.setY(i,heightAt(pos.getX(i),pos.getZ(i)))
ground.computeVertexNormals()
const surface=new T.Mesh(ground,new T.MeshStandardNodeMaterial({roughness:1}))
surface.receiveShadow=true
plot.add(surface)

const stone=new T.MeshStandardMaterial({color:0xe9dfca,roughness:.82})
const blocks=[[-2.45,-1.45,.84,2.48],[-.65,-1.95,.64,2.24],[1.16,-2.36,.5,1.97]]
const casters=blocks.map(([x,z,width,height])=>{
  const block=new T.Mesh(new T.BoxGeometry(width,height,.66),stone)
  block.position.set(x,height/2-.45,z)
  block.castShadow=block.receiveShadow=true
  plot.add(block)
  return block
})

const sky=new T.HemisphereLight(0xdce9ff,0xe5ccab,1.22)
const sun=new T.DirectionalLight(0xfff0ce,4.1)
sun.target.position.copy(plot.position)
scene.add(sky,sun,sun.target)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:.1,far:30})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(1024,1024)
sun.shadow.normalBias=.012
sun.shadow.bias=-.0002
// Static objects cast shadows, moving blades only receive. Update on light changes.
sun.shadow.autoUpdate=false
// The only scene-specific input is terrain and a footprint mask.
const options={
  extent:6, seed:144, heightAt,
  densityAt:(x,z)=>blocks.some(([a,b,w])=>Math.abs(x-a)<w/2&&Math.abs(z-b)<.33)?0:1
}
const plant=document.querySelector('#plant')
function appendGroup(label,keys,items){
  const group=document.createElement('optgroup')
  group.label=label
  for(const key of keys)group.append(new Option(items[key].label,key))
  plant.append(group)
}
appendGroup('Farmland',Object.keys(arableProfiles),arableProfiles)
for(const [i,keys] of cropSets.entries())appendGroup(families[i],keys,plantCatalog)
const controls=[...document.querySelectorAll('[data-condition]')]
if([...plant.options].some(o=>o.value===query.get('plant')))plant.value=query.get('plant')
let meadow,custom=query.has('maturity')
for(const input of controls){
  if(query.has(input.id)&&Number.isFinite(+query.get(input.id)))input.value=query.get(input.id)
  input.oninput=()=>{
    if(input.id==='maturity')custom=true
    adjust()
  }
}
function adjust(){
  const conditions={}
  for(const input of controls){
    conditions[input.id]=Number(input.value)/100
    input.nextElementSibling.textContent=input.value+'%'
  }
  meadow.setConditions(conditions)
  request()
}
let canopyOffset=0
function framePlot(){
  // Give the cast shadow and the receiving foliage room in portrait views.
  const portrait=T.MathUtils.clamp((1.2-camera.aspect)/.7,0,1)
  camera.fov=42+13*portrait
  camera.position.set(1.05+.3*portrait,2.1+canopyOffset+1.7*portrait,4.7+.8*portrait)
  camera.lookAt(rig.position.clone().add(new T.Vector3(
    -.72-.88*portrait,.47+canopyOffset-.37*portrait,-.6+.7*portrait
  )))
  camera.updateProjectionMatrix()
}
function populate(){
  meadow?.dispose()
  const name=plant.value,flowers=name==='wildflowers'
  const biome=name==='hayfield'?'meadow':name==='meadow'?null:name
  const site=biomeProfiles[biome],vine=name==='vineyard'
  const profile=vine?vineyardProfile:site??cropProfiles[name]
  const height=profile?.height??(flowers?.72:name==='lawn'?.088:.36)
  if(!custom)document.querySelector('#maturity').value=profile?String(Math.round((profile.maturity??.6)*100)):'50'
  meadow=flowers?createWildflowers({...options,density:.52}):
    name==='hops'?createHopYard(options):
    site?createBiome({...options,biome}):
    vine?createVineyard({...options,training:['lyre','y'].includes(query.get('training'))?query.get('training'):'arch'}):
    profile?createCrop({...options,species:name}):createGrass({...options,style:name,height})
  plot.add(meadow.group)
  surface.material.dispose()
  surface.material=new T.MeshStandardNodeMaterial({roughness:1})
  surface.material.colorNode=meadow.groundColorNode(positionLocal.xz)
  // Keep the receiver and caster silhouettes in frame even above tall maize.
  const shift=height-.36
  canopyOffset=shift
  framePlot()
  for(const [i,block] of casters.entries()){
    const h=blocks[i][3]
    block.scale.y=(h+shift)/h
    block.position.y=.5*(h+shift)-.45
  }
  sun.shadow.needsUpdate=true
  data.plant=name
  adjust()
}
plant.onchange=populate
const slider=document.querySelector('#sun'), shadow=document.querySelector('#shadow')
const pause=document.querySelector('#pause'), data=renderer.domElement.dataset
let frame=0, last=0, time=0, paused=query.has('pause')
const timing=renderer.backend.trackTimestamp
let pending=false
function request(){
  if(!frame&&!document.hidden)frame=requestAnimationFrame(draw)
  data.loopRunning=String(!!frame)
}
function draw(now){
  frame=0
  if(document.hidden)return
  const gap=now-last
  if(gap<1000/60-.4){request();return}
  last=now
  if(!paused)time+=Math.min(.05,gap*.001)
  meadow.update(camera,time,.62)
  renderer.render(scene,camera)
  if(timing&&!pending){
    pending=true
    renderer.resolveTimestampsAsync().then(ms=>{
      data.gpuMs=ms
      data.samples=Number(data.samples||0)+1
    }).finally(()=>{pending=false})
  }
  data.backend=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
  data.loopRunning='false'
  if(!paused)request()
}
function placeSun(){
  const azimuth=Number(slider.value)*Math.PI/180
  sun.position.set(10*Math.sin(azimuth),5,-10*Math.cos(azimuth)).add(plot.position)
  sun.shadow.needsUpdate=true
  request()
}
slider.oninput=placeSun
shadow.onclick=()=>{
  sun.shadow.intensity=1-sun.shadow.intensity
  shadow.textContent=sun.shadow.intensity?'Shadows on':'Shadows off'
  shadow.ariaPressed=String(!!sun.shadow.intensity)
  request()
}
pause.textContent=paused?'Resume':'Pause'
pause.onclick=()=>{
  paused=!paused
  pause.textContent=paused?'Resume':'Pause'
  request()
}
function resize(){
  camera.aspect=innerWidth/innerHeight
  framePlot()
  renderer.setPixelRatio(Math.min(1.5,devicePixelRatio))
  renderer.setSize(innerWidth,innerHeight,false)
  request()
}
window.addEventListener('resize',resize)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(frame);frame=0;data.loopRunning='false'}
  else request()
})
populate()
placeSun()
resize()
