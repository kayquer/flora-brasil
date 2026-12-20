import * as T from 'three/webgpu'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {createWallPlant,plantTaxa} from 'flora-brasil'
import {guide,landscape,habits,cameraView} from './climber-stage.js'

const $=q=>document.querySelector(q),all=q=>document.querySelectorAll(q)
const query=new URLSearchParams(location.search),stage=$('#stage'),notice=$('#status')
const supports=all('[data-site]'),views=all('[data-view]')
const options=(id,v)=>{if([...$(id).options].some(o=>o.value===v))$(id).value=v}
options('#species',query.get('species'));options('#season',query.get('season'))
const sliders=all('input[type=range]')
for(const el of sliders)if(query.has(el.id))el.value=query.get(el.id)
let site=[...supports].find(i=>i.dataset.site===query.get('site'))?.dataset.site??'wall'
let view=[...views].find(i=>i.dataset.view===query.get('view'))?.dataset.view??'overview'
const seed=Number.isSafeInteger(Number(query.get('seed')))&&query.has('seed')?Number(query.get('seed')):57
const get=k=>Number($('#'+k).value)/100
const age=()=>({spring:.187,summer:$('#species').value==='houseVine'?.835:.488,autumn:.879,winter:1})[$('#season').value]
const settings=()=>({
  species:$('#species').value,seed,...guide(site),density:get('density'),spread:get('spread'),
  growth:get('growth'),season:$('#season').value,maturity:age(),castShadow:true,quality:query.has('eco')?0:1
})

const renderer=new T.WebGPURenderer({antialias:true,forceWebGL:query.has('gl')})
await renderer.init()
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const canvas=renderer.domElement
stage.append(canvas)
canvas.dataset.backend=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
canvas.setAttribute('aria-label','Drag to orbit the plant and scroll to zoom')
const camera=new T.PerspectiveCamera(39,1,.022,125)
const orbit=new OrbitControls(camera,canvas)
orbit.minDistance=.36;orbit.maxDistance=23;orbit.maxPolarAngle=Math.PI*.571
orbit.enableDamping=false
const scene=new T.Scene()
scene.background=new T.Color(0xc3d4c7)
scene.fog=new T.Fog(0xbed3c9,5.63,23)
const domeGeometry=new T.SphereGeometry(57,32,28)
const normals=domeGeometry.attributes.normal,colors=new Float32Array(normals.count*3)
const sky=new T.Color(0x70afce)
for(let i=0;i<normals.count;i++){
  const t=T.MathUtils.smoothstep(normals.getY(i),-.01,.497)
  scene.fog.color.clone().lerp(sky,t).toArray(colors,i*3)
}
domeGeometry.setAttribute('color',new T.BufferAttribute(colors,3))
const dome=new T.Mesh(domeGeometry,new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true,depthWrite:false,fog:false}))
dome.renderOrder=-10;scene.add(dome)
const hemi=new T.HemisphereLight(0xd7e9ff,0xffd49d,1.763)
const key=new T.DirectionalLight(0xffe6bf,3.54)
key.target.position.set(0,1.16,-.13)
key.position.set(-4.785,8.52,4.2)
key.castShadow=true
Object.assign(key.shadow.camera,{left:-2.75,right:2.75,bottom:-2.75,top:2.75,near:.5,far:25})
key.shadow.camera.updateProjectionMatrix()
key.shadow.mapSize.setScalar(query.has('eco')?1024:2048)
key.shadow.bias=-.00014;key.shadow.normalBias=.0022
key.shadow.radius=1.86;key.shadow.intensity=.93
const rim=new T.DirectionalLight(0xffe6a3,1.579)
rim.position.set(1.71,.746,-1.03)
scene.add(hemi,key,key.target,rim)
const setSite=landscape(scene)
let plant,raf=0,stamp=0,elapsed=0,playing=false,progress=0,frameCount=0,manual=false,queued
let wind=!query.has('pause')&&!matchMedia('(prefers-reduced-motion: reduce)').matches
function values(){
  for(const el of sliders){
    const value=Number(el.value)
    el.parentElement.querySelector('output').value=el.id==='spread'?value+' cm':Math.round(value)+'%'
  }
}
function queryState(){
  const p=new URLSearchParams(query)
  p.set('site',site);p.set('species',$('#species').value);p.set('season',$('#season').value)
  p.set('view',view)
  for(const el of sliders)p.set(el.id,el.value)
  if(wind)p.delete('pause');else p.set('pause','')
  if(location.protocol!=='file:')history.replaceState(null,'','?'+p)
}
function request(){
  if(!raf&&!document.hidden)raf=requestAnimationFrame(frame)
}
function home(){
  manual=false
  const {focus,range,azimuth,altitude}=cameraView(site,view,camera.aspect)
  orbit.target.fromArray(focus)
  camera.position.setFromSphericalCoords(range,Math.PI*.5-altitude,azimuth).add(orbit.target)
  orbit.update()
  for(const b of views)b.setAttribute('aria-pressed',String(b.dataset.view===view))
  request()
}
function resize(){
  const {width:w,height:h}=stage.getBoundingClientRect()
  if(!w||!h)return
  const scale=Math.min(devicePixelRatio,1.75,1960/w,1320/h)
  renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
  camera.aspect=w/h;camera.updateProjectionMatrix()
  if(!manual)home()
  request()
}
function plantNow(){
  clearTimeout(queued);queued=null
  const opts=settings(),next=createWallPlant(opts)
  plant?.dispose()
  plant=next;scene.add(plant.group)
  const {species}=opts
  $('#name').textContent=$('#species').selectedOptions[0].text
  $('#latin').textContent=plantTaxa[species].scientificName
  $('#habit').textContent=habits[species]
  for(const b of supports)b.setAttribute('aria-pressed',String(b.dataset.site===site))
  $('[data-view="back"]').textContent=site==='window'||site==='corner'?'Side':'Back'
  canvas.dataset.species=species;canvas.dataset.site=site
  canvas.dataset.leaves=plant.outline.leaves
  canvas.dataset.rebuilds=1+Number(canvas.dataset.rebuilds||0)
  queryState()
  request()
}
function windState(){
  $('#wind').setAttribute('aria-pressed',String(wind))
  queryState();request()
}
function replay(active){
  playing=active
  $('#replay').textContent=playing?'Stop growth':'Replay growth'
  if(active){progress=0;stamp=0;$('#growth').value=0;plant.setGrowth(0);values()}
  queryState();request()
}
function frame(now){
  raf=0
  if(document.hidden||!plant)return
  const interval=1000/30
  if(stamp&&now-stamp<interval-.6){request();return}
  const dt=stamp?Math.min(.075,(now-stamp)*.001):0
  stamp=now
  if(wind)elapsed+=dt
  if(playing){
    progress=Math.min(1,progress+dt/8)
    $('#growth').value=100*progress
    plant.setGrowth(progress);values()
    if(progress===1)replay(false)
  }
  camera.updateMatrixWorld()
  dome.position.copy(camera.position)
  plant.update(camera,elapsed,wind?.61:0)
  renderer.render(scene,camera)
  const active=plant.group.children.find(m=>m.visible)
  const triangles=active?active.geometry.drawRange.count/3:0
  const tier=active?.name.split(' · ').at(-1)??'hidden'
  const metrics=[canvas.dataset.backend,tier,triangles.toLocaleString('en-US')+' triangles'].join(' · ')
  if($('#stats').textContent!==metrics)$('#stats').textContent=metrics
  canvas.dataset.lod=tier;canvas.dataset.triangles=triangles;canvas.dataset.frames=++frameCount
  canvas.dataset.loopRunning=wind||playing?'true':'false'
  notice.hidden=true
  if(wind||playing)request()
}
for(const button of supports)button.onclick=()=>{
  if(site===button.dataset.site)return
  site=button.dataset.site
  setSite(site);view='overview';home();plantNow()
}
for(const button of views)button.onclick=()=>{view=button.dataset.view;home();queryState()}
$('#species').onchange=plantNow
$('#season').onchange=()=>{
  plant.setConditions({season:$('#season').value,maturity:age()})
  queryState();request()
}
for(const el of sliders){
  el.oninput=()=>{
    values()
    if(el.id==='growth'){
      if(playing)replay(false)
      plant.setGrowth(get('growth'));request()
    }else{
      clearTimeout(queued)
      queued=setTimeout(plantNow,105)
    }
  }
  el.onchange=()=>{if(queued)plantNow();queryState()}
}
$('#replay').onclick=()=>replay(!playing)
$('#wind').onclick=()=>{wind=!wind;windState()}
document.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!e.repeat&&!e.target.closest('button,input,select')){
    e.preventDefault();replay(!playing)
  }
})
orbit.addEventListener('start',()=>{
  manual=true
  for(const b of views)b.setAttribute('aria-pressed','false')
})
orbit.addEventListener('change',()=>{
  if(camera.position.y<.038){camera.position.y=.038;camera.lookAt(orbit.target)}
  request()
})
document.addEventListener('visibilitychange',()=>{
  if(raf)cancelAnimationFrame(raf)
  raf=stamp=0
  if(!document.hidden)request()
})
let copied
$('#copy').onclick=async()=>{
  const opts=settings()
  const src=JSON.stringify(opts,(key,value)=>key==='clearanceAt'?'@aperture':value,2)
    .replace('"@aperture"',()=>String(opts.clearanceAt))
  const js="import { createWallPlant } from 'flora-brasil'\n\nconst vine = createWallPlant("+src+")\nscene.add(vine.group)\n\n// In your render loop\nvine.update(camera, seconds, "+(wind?.61:0)+")"
  try{
    await navigator.clipboard.writeText(js)
    $('#copy').textContent='Copied'
    clearTimeout(copied);copied=setTimeout(()=>{$('#copy').textContent='Copy JS'},1300)
  }catch{window.prompt('Copy the plant setup',js)}
}
new ResizeObserver(resize).observe(stage)
setSite(site);values();plantNow();resize();windState()
