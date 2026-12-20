import * as T from 'three/webgpu'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {createSurfaceCover,surfaceProfiles} from 'flora-brasil'
import {studio,habitat,substrate,localModel} from './moss-scene.js'
import swatches from './moss-brushes.webp?inline'

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const q=new URLSearchParams(location.search),stage=$('#stage'),ring=$('#ring'),status=$('#status')
const supports=all('[data-site]'),actions=all('[data-tool]'),views=all('[data-view]')
const species=['mix',...Object.keys(surfaceProfiles)]
const names=['Mix','Cushion','Feather','Star','Silver','Gold','Reindeer']
const labels=['Mixed colony',...Object.values(surfaceProfiles).map(p=>p.label)]
const eco=q.has('eco'),seed=Number.isSafeInteger(+q.get('seed'))&&q.has('seed')?+q.get('seed'):713
const value=id=>Number($('#'+id).value)/100
const options=()=>({wetness:value('wetness'),shade:value('shade')})
let chosen=species.includes(q.get('species'))?q.get('species'):'mix'
let site,tool='paint',view=q.get('view')==='detail'?'detail':'overview',version=0
let editing=null,playing=false,cover,model,focus,size,timer,clock=0,stamp=0,raf=0,frames=0,shown=0
let undo=[],commands=[],lastLod='',messageTimer,shadowVersion=-1
function message(text,timeout=0){
  clearTimeout(messageTimer)
  status.textContent=text;status.hidden=!text
  if(timeout)messageTimer=setTimeout(()=>message(''),timeout)
}

for(const [i,s] of species.entries()){
  const b=document.createElement('button')
  b.dataset.species=s;b.setAttribute('aria-label',labels[i])
  b.title=i?labels[i]+' · '+surfaceProfiles[s].scientificName:labels[i]
  const disk=document.createElement('i')
  disk.style.backgroundImage='url("'+swatches+'")'
  disk.style.setProperty('--sw',i*100/6+'%')
  b.append(disk,names[i]);b.onclick=()=>{choose(s);pick('paint');remember()}
  $('#palette').appendChild(b)
}
function choose(s){
  chosen=s
  for(const el of all('[data-species]'))el.setAttribute('aria-pressed',el.dataset.species===s)
  $('#name').textContent=labels[species.indexOf(s)]
  $('#reference').hidden=s==='mix'
  $('#scientific').textContent=surfaceProfiles[s]?.scientificName??''
}
function remember(){
  if(!site||location.protocol==='file:'||site==='custom')return
  const p=new URLSearchParams(q)
  p.set('site',site);p.set('species',chosen);p.set('view',view);p.set('lod',$('#lod').value)
  for(const el of all('input[type=range]'))p.set(el.id,el.value)
  history.replaceState(null,'','?'+p)
}
function readouts(){
  for(const el of all('input[type=range]'))$('output[for="'+el.id+'"]').value=el.value+(el.id==='radius'?' cm':'%')
}
for(const el of all('input[type=range]'))if(q.has(el.id)&&q.get(el.id)!=='')el.value=q.get(el.id)
if(all('#lod option').some(o=>o.value===q.get('lod')))$('#lod').value=q.get('lod')
choose(chosen);readouts()

const renderer=new T.WebGPURenderer({antialias:true,forceWebGL:q.has('gl')})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.009,120)
const canvas=renderer.domElement
canvas.setAttribute('aria-label','Paint the surface, right-drag to rotate and scroll to zoom')
const orbit=new OrbitControls(camera,canvas)
orbit.enableDamping=false;orbit.enablePan=false;orbit.zoomSpeed=.84
orbit.maxPolarAngle=Math.PI*.504
orbit.mouseButtons.RIGHT=T.MOUSE.ROTATE
const refresh=studio(renderer,scene,eco)
function pick(id){
  tool=id
  for(const el of actions)el.setAttribute('aria-pressed',el.dataset.tool===id)
  const rotate=id==='orbit'
  orbit.mouseButtons.LEFT=rotate?T.MOUSE.ROTATE:null
  orbit.touches.ONE=rotate?T.TOUCH.ROTATE:null
  orbit.touches.TWO=T.TOUCH.DOLLY_ROTATE
  ring.dataset.mode=id;ring.style.display='none'
  canvas.style.cursor=rotate?'grab':'crosshair'
  const touch=matchMedia('(pointer:coarse)').matches
  const action={paint:'paint',wear:'press a trail',scrape:'remove growth',orbit:'rotate'}[id]
  $('#hint').textContent=touch?'Drag to '+action+' · Pinch to zoom':rotate?'Drag to orbit · Scroll to zoom':
    'Drag to '+action+' · Right-drag to orbit · Scroll to zoom'
}
function selectLOD(){
  const lod=$('#lod').value,debug=['coverage','moisture'].includes(lod)
  cover?.setLOD(debug?'mid':lod);cover?.setDebug(debug?lod:'none')
  shadowVersion=-1
  const key=$('#scale')
  key.hidden=!debug
  key.dataset.map=lod
  key.firstElementChild.textContent=lod==='moisture'?'Dry':'Bare'
  key.lastElementChild.textContent=lod==='moisture'?'Wet':'Full'
  request()
}
function frameView(){
  if(!cover)return
  const close=view==='detail',aspect=camera.aspect
  const sideways=site==='custom'&&size.z>size.x*1.98
  const overhead=site==='custom'&&size.y<.56
  const scale=Math.max(size.y,(sideways?size.x:size.z)*(overhead?.968:.67),(sideways?size.z:size.x)/aspect*.897)
  const depth=site==='wall'?.19:site==='root'?.738:.499
  const range=close?Math.max(.56,scale*.555):scale*2.23+depth
  const tilt=site==='wall'?.174:overhead?.982:site==='root'?.488:.513
  const az=sideways?1.408:site==='root'?.167:site==='wall'?.33:.31
  orbit.target.copy(focus)
  if(close){
    // Aim the close view at an actual covered point, even on a hollow scan.
    const {amount,net}=cover.field,p=new T.Vector3(),t=new T.Vector3(),normal=new T.Vector3()
    const forward=new T.Vector3(Math.sin(az)*Math.cos(tilt),Math.sin(tilt),Math.cos(az)*Math.cos(tilt))
    const local=cover.group.worldToLocal(focus.clone())
    let best=-Infinity
    for(let i=0;i<net.count;i++){
      p.fromArray(net.position,i*3);normal.fromArray(net.normal,i*3)
      const score=.596*amount[i]+.294*normal.dot(forward)+.196*normal.y+(p.dot(forward)-local.dot(forward))*1.29-.412*p.distanceTo(local)
      if(score>best){best=score;t.copy(p)}
    }
    orbit.target.copy(cover.group.localToWorld(t))
  }else orbit.target.y-=site==='root'?.065:site==='stone'?.041:0
  camera.position.set(Math.sin(az)*Math.cos(tilt),Math.sin(tilt),Math.cos(az)*Math.cos(tilt))
    .multiplyScalar(range).add(orbit.target)
  orbit.minDistance=.184
  orbit.maxDistance=Math.max(11,range*3.1)
  moved=true;orbit.update()
  for(const el of views)el.setAttribute('aria-pressed',el.dataset.view===view)
  remember();request()
}
function resize(){
  const {clientWidth:w,clientHeight:h}=stage
  camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(eco?1:1.75,devicePixelRatio,Math.sqrt((eco?1.12e6:2.47e6)/Math.max(w*h,1))))
  renderer.setSize(Math.max(w,1),Math.max(h,1),false)
  if(views.some(el=>el.getAttribute('aria-pressed')==='true'))frameView()
  request()
}
function request(){
  if(raf||document.hidden||!cover)return
  // A rate-limited brush stroke can still have a final frame queued.
  if(canvas.dataset.loopRunning!=='true')canvas.dataset.loopRunning=true
  raf=requestAnimationFrame(draw)
}
function animation(on){
  clearTimeout(timer);playing=on;clock=0
  $('#grow').setAttribute('aria-pressed',on)
  $('#grow span').textContent=on?'Pause':'Grow'
  request()
}
// Constrain inspection to the outside of the mesh. Only cast when the
// camera moved close enough to enter the subject's bounding sphere.
const probe=new T.Raycaster(),direction=new T.Vector3(),outer=new T.Vector3()
let moved=true
function avoidClipping(){
  if(!moved)return
  moved=false
  const dist=direction.subVectors(camera.position,orbit.target).length()
  const extent=.5*size.length()+orbit.target.distanceTo(focus)+.23
  if(dist>=extent)return
  direction.normalize()
  outer.copy(orbit.target).addScaledVector(direction,extent)
  probe.set(outer,direction.negate())
  probe.far=extent+.04
  const hit=probe.intersectObject(model.mesh,false)[0]
  if(!hit)return
  const stop=extent-hit.distance+.164
  if(stop>dist)camera.position.copy(orbit.target).addScaledVector(direction,-stop)
}
function draw(now){
  raf=0
  if(!cover||document.hidden)return
  if(stamp&&now-stamp<1000/30-.6){request();return}
  stamp=now
  if(playing){
    const steps=clock?Math.min(3,Math.floor((now-clock)/100)):0
    if(!clock)clock=now
    if(steps>0){
      const seconds=steps/10;clock+=steps*100
      const changed=cover.advance(seconds)
      if(changed){
        const last=commands.at(-1)
        if(last?.[0]==='grow'&&last[1]+steps<=300)last[1]+=steps
        else commands.push(['grow',steps])
      }else animation(false)
    }
  }
  avoidClipping()
  camera.updateMatrixWorld()
  cover.update(camera)
  const {lod,triangles,draws,tufts,samples,coverage,updates}=cover.stats
  if(cover.field.revision!==shadowVersion||lod!==lastLod||lod==='near'){
    refresh(size,value('shade'));lastLod=lod;shadowVersion=cover.field.revision
  }
  renderer.render(scene,camera)
  const title=canvas.dataset.backend+' · '+lod+' · '+triangles.toLocaleString('en-US')+' triangles'
  $('#stats').textContent=title
  $('#meter').textContent=Math.round(coverage*100)+'% cover'
  Object.assign(canvas.dataset,{site,frames:++frames,lod,triangles,draws,tufts,samples,coverage,updates,revision:cover.field.revision,loopRunning:!!(playing||raf)})
  clearTimeout(timer)
  if(playing)timer=setTimeout(request,Math.max(1,Math.ceil(100+clock-performance.now())))
}

function checkpoint(){
  if(!cover)return
  undo.push({state:cover.field.snapshot(),length:commands.length,last:commands.at(-1)?.slice()})
  if(undo.length>14)undo.shift()
  $('#undo').disabled=false
}
function goBack(){
  if(!undo.length)return
  animation(false)
  const {state,length,last}=undo.pop()
  cover.field.restore(state)
  commands.length=length
  if(last)commands[length-1]=last
  $('#wetness').value=Math.round(100*state.wetness);$('#shade').value=Math.round(100*state.shade)
  $('#undo').disabled=!undo.length
  readouts();remember();request()
}
let initial
function changePreset(action){
  if(!cover)return
  checkpoint();animation(false)
  const coverage=action==='clear'?0:action==='reset'?initial.coverage:.887
  const species=action==='reset'?'mix':chosen
  if(action==='reset'){
    $('#wetness').value=66;$('#shade').value=52;$('#radius').value=14
    conditions();readouts();choose('mix');pick('paint')
  }
  cover.fill({species,coverage})
  commands.push(['fill',species,coverage])
  request();remember()
}
function conditions(){
  if(!cover)return
  cover.setConditions(options())
  if(commands.at(-1)?.[0]==='climate')commands.pop()
  commands.push(['climate',value('wetness'),value('shade')])
  request()
}
function settings(site){
  return {seed,coverage:({stone:.534,root:.487,wall:.448,custom:.498})[site],species:chosen,
    ...options(),spacing:eco?.052:.034,maxTufts:eco?0:4240,detailDensity:2074,
    near:3.083,far:9.85,castShadow:true}
}
async function load(siteName,file){
  const token=++version
  animation(false)
  message(siteName==='custom'?'Reading the local mesh…':'Preparing the '+siteName+'…')
  let next,layer
  try{
    next=file?await localModel(file):substrate(await habitat(siteName,seed),siteName)
    if(token!==version){next.dispose();return}
    const opts=settings(siteName)
    next.display.updateMatrixWorld(true)
    layer=createSurfaceCover({surface:next.mesh,...opts})
    const bounds=new T.Box3().setFromObject(next.display)
    next.mesh.add(layer.group)
    const previous=model,old=cover
    initial=opts;cover=layer;model=next;site=siteName
    focus=bounds.getCenter(new T.Vector3());size=bounds.getSize(new T.Vector3())
    editing=null;ring.style.display='none'
    previous?.display.removeFromParent()
    scene.add(model.display);model.display.updateMatrixWorld(true)
    old?.dispose();previous?.dispose()
    commands=[];undo=[];$('#undo').disabled=true
    for(const b of supports)b.setAttribute('aria-pressed',b.dataset.site===site)
    $('#open').setAttribute('aria-pressed',site==='custom')
    shadowVersion=-1;shown++
    selectLOD();frameView()
    message('')
    canvas.dataset.generations=shown
    canvas.dataset.support=site
  }catch(error){
    if(layer!==cover){layer?.dispose();next?.dispose()}
    if(token===version)message(error.message||'This model could not be opened.',5500)
  }
}

const ray=new T.Raycaster(),ndc=new T.Vector2(),sample=new T.Vector3()
function hitAt(x,y){
  const rect=canvas.getBoundingClientRect()
  ndc.set((x-rect.left)*2/rect.width-1,1-(y-rect.top)*2/rect.height)
  ray.setFromCamera(ndc,camera)
  return ray.intersectObject(model.mesh,false)[0]
}
function hover(x,y,hit){
  if(!hit||tool==='orbit'){ring.style.display='none';return}
  const rect=canvas.getBoundingClientRect(),z=-sample.copy(hit.point).applyMatrix4(camera.matrixWorldInverse).z
  const diameter=rect.height*value('radius')*camera.projectionMatrix.elements[5]/Math.max(z,.01)
  Object.assign(ring.style,{width:diameter+'px',height:diameter+'px',left:x-rect.left+'px',top:y-rect.top+'px',display:'block'})
}
function dab(hit){
  if(!hit)return
  const opts={radius:value('radius'),species:chosen,mode:tool,faceIndex:hit.faceIndex}
  const p=cover.group.worldToLocal(hit.point.clone())
  if(cover.field.paint(p,opts)){
    commands.push(['dab',p.x,p.y,p.z,opts.faceIndex,tool,chosen,opts.radius])
    request()
  }
}
function firstDab(){
  if(!editing?.pending)return
  checkpoint()
  editing.resume=playing
  if(playing)animation(false)
  dab(editing.pending)
  editing.pending=null
}
function begin(e){
  const touch=e.pointerType==='touch'
  // Let OrbitControls see both touches. Commit the first mark only
  // after movement or release, so a two-finger pinch leaves no dot.
  if(touch&&!e.isPrimary){
    if(editing)end({pointerId:editing.id,pointerType:'touch'})
    return
  }
  if(e.button!==0||!cover||tool==='orbit'||!e.isPrimary)return
  const hit=hitAt(e.clientX,e.clientY)
  if(!hit)return
  if(!touch){
    e.preventDefault();e.stopImmediatePropagation()
    canvas.setPointerCapture(e.pointerId)
  }
  editing={id:e.pointerId,x:e.clientX,y:e.clientY,pending:hit}
  hover(e.clientX,e.clientY,hit)
  if(!touch)firstDab()
}
let hovered=0
function move(e){
  if(!cover||tool==='orbit')return
  const x=e.clientX,y=e.clientY
  if(!editing){
    if(e.buttons||e.pointerType==='touch'||e.timeStamp-hovered<16)return
    hovered=e.timeStamp
    hover(x,y,hitAt(x,y));return
  }
  if(e.pointerId!==editing.id)return
  const dx=x-editing.x,dy=y-editing.y,length=Math.hypot(dx,dy)
  if(editing.pending&&length<4)return
  firstDab()
  const steps=Math.min(12,Math.ceil(length/Math.max(3,ring.offsetWidth*.135)))
  let hit
  for(let i=1;i<=steps;i++){
    hit=hitAt(editing.x+dx*i/steps,editing.y+dy*i/steps)
    dab(hit)
  }
  if(steps)hover(x,y,hit)
  editing.x=x;editing.y=y
}
function end(e){
  if(e.pointerId!==editing?.id)return
  if(e.type==='pointerup')firstDab()
  if(editing.resume)animation(true)
  editing=null
  if(e.pointerType==='touch')ring.style.display='none'
}
function recipe(){
  const custom=site==='custom'
  const setup={...initial}
  const last=commands.findLastIndex(([type])=>type==='fill')
  if(last>=0){
    const [,species,coverage]=commands[last]
    const climate=commands.slice(0,last).findLast(([type])=>type==='climate')
    Object.assign(setup,{species,coverage})
    if(climate){setup.wetness=climate[1];setup.shade=climate[2]}
  }
  const edits=commands.slice(last+1)
  const code=custom?[
    "import { Matrix4 } from 'three'",
    "import { createSurfaceCover, createSurfaceProxy } from 'flora-brasil'",
    '',
    '// Use the scene from the same GLB, before adding other meshes.',
    'const mesh = createSurfaceProxy(model)',
    'model.add(mesh)',
    'const scale = '+model.scale,
    'const matrix = new Matrix4().makeScale(scale, scale, scale)'
  ]:[
    "import { createSurfaceCover } from 'flora-brasil'",
    '',
    '// Use the same static mesh, triangle order and scale as the study.'
  ]
  code.push('const cover = createSurfaceCover({ surface: mesh, '+(custom?'matrix, ':'')+'...'+JSON.stringify(setup)+' })',
    'mesh.add(cover.group)')
  if(edits.length)code.push(
    'const edits = '+JSON.stringify(edits),
    'for (const [action, ...a] of edits) {',
    "  if (action === 'fill') cover.fill({ species: a[0], coverage: a[1] })",
    "  if (action === 'grow') cover.advance(a[0] / 10)",
    "  if (action === 'climate') cover.setConditions({ wetness: a[0], shade: a[1] })",
    "  if (action === 'dab') cover.field.paint(a.slice(0, 3), { faceIndex: a[3], mode: a[4], species: a[5], radius: a[6] })",
    '}')
  code.push('','// After moving the camera each frame','cover.update(camera)')
  return code.join('\n')
}

for(const el of supports)el.onclick=()=>load(el.dataset.site)
for(const el of actions)el.onclick=()=>pick(el.dataset.tool)
for(const el of views)el.onclick=()=>{view=el.dataset.view;frameView()}
$('#lod').onchange=()=>{selectLOD();remember()}
$('#undo').onclick=goBack
for(const id of ['reset','clear','fill'])$('#'+id).onclick=()=>changePreset(id)
$('#grow').onclick=()=>{
  if(!cover)return
  if(!playing){
    if(!cover.field.amount.some(a=>a>0)){message('Paint a patch to start a colony.',1800);return}
    checkpoint()
  }
  animation(!playing)
}
let copied
$('#copy').onclick=async()=>{
  if(!cover)return
  const code=recipe(),copy=$('#copy')
  try{
    await navigator.clipboard.writeText(code)
    clearTimeout(copied)
    copy.textContent='Copied'
    copied=setTimeout(()=>{copy.textContent='Copy JS'},1900)
  }catch{window.prompt('Copy the surface recipe',code)}
}
$('#open').onclick=()=>$('#file').click()
$('#file').onchange=e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(file)load('custom',file)
}
window.addEventListener('dragover',e=>e.preventDefault())
window.addEventListener('drop',e=>{
  e.preventDefault()
  const file=e.dataTransfer.files[0]
  if(file)load('custom',file)
})
for(const el of all('input[type=range]')){
  let active=false
  el.oninput=()=>{
    readouts()
    if(el.id==='radius'){ring.style.display='none';return}
    if(!active){checkpoint();active=true}
    conditions()
  }
  el.onchange=()=>{active=false;remember()}
}
orbit.addEventListener('change',()=>{moved=true;ring.style.display='none';request()})
orbit.addEventListener('start',()=>{
  ring.style.display='none'
  for(const el of views)el.setAttribute('aria-pressed',false)
})
canvas.addEventListener('pointerdown',begin,true)
canvas.addEventListener('pointermove',move)
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,end)
canvas.addEventListener('pointerleave',()=>{ring.style.display='none'})
window.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!e.shiftKey){
    e.preventDefault();goBack()
  }
})
document.addEventListener('visibilitychange',()=>{
  if(raf)cancelAnimationFrame(raf)
  clearTimeout(timer)
  raf=stamp=clock=0
  if(document.hidden)canvas.dataset.loopRunning=false
  else request()
})
async function start(){
  try{
    await renderer.init()
    stage.prepend(canvas)
    canvas.dataset.backend=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
    pick('paint');resize()
    new ResizeObserver(resize).observe(stage)
    await load(supports.some(el=>el.dataset.site===q.get('site'))?q.get('site'):'stone')
  }catch(error){message(error.message||'This study needs WebGPU or WebGL 2.')}
}
start()
