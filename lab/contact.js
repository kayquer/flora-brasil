import * as T from 'three/webgpu'
import {
  Fn,abs,attribute,clamp,dot,float,fwidth,max,mix,normalView,positionGeometry,positionLocal,
  positionWorld,sin,smoothstep,uniform,varying,vec2,vec3,vec4
} from 'three/tsl'
import {createGrass,createCrop,createPlantContacts,createObstacleMask} from 'flora-brasil'
import {labBackdrop} from './horizon.js'

const $=q=>document.querySelector(q),q=new URLSearchParams(location.search),stage=$('#stage')
const r=new T.WebGPURenderer({antialias:true,forceWebGL:q.has('gl')})
await r.init()
r.autoClear=false
const canvas=r.domElement
stage.append(canvas)
const gpu=r.backend.isWebGPUBackend
$('#backend').textContent=gpu?'WebGPU':'WebGL 2'
const camera=new T.PerspectiveCamera(42,1,.022,90)
const pos=new T.Vector3(),fixedXZ={x:.075,z:.01}
const buttons=document.querySelectorAll('[data-plant]')
const sky=labBackdrop()
sky.paint('noon')
const skyMesh=[sky(0),sky(0)],haze=0xbcd8d9
let plant='maize'
for(const el of buttons)if(el.dataset.plant===q.get('plant'))plant=el.dataset.plant
let motion=[...$('#walk').options].find(o=>o.value===q.get('motion'))?.value??'walk'
let w,h,pw,ph,stacked,stageTime,previousStamp=0,raf=0
let paused=q.has('pause')||matchMedia('(prefers-reduced-motion: reduce)').matches
let top=q.has('top'),xray=q.has('xray'),scenes=[],hold=null,phaseOffset=0,first=true
let bodies,grade,controller,radius,height,small,still,leaves,duo
const terrain=(x,z)=>grade*(x+.22*z)
function surfaceAt(x,z,out){
  out.height=terrain(x,z)
  out.normal.set(-grade,1,-grade*.22).normalize()
}
function resize(){
  const rect=stage.getBoundingClientRect()
  const factor=Math.min(1.5,devicePixelRatio,1800/rect.width,1160/rect.height)
  w=2*Math.ceil(rect.width*factor/2);h=2*Math.ceil(rect.height*factor/2)
  stacked=matchMedia('(max-aspect-ratio:4/5)').matches
  pw=stacked?w:w/2;ph=stacked?h/2:h
  r.setSize(w,h,false)
  camera.aspect=pw/ph
  request()
}
function adjustCamera(){
  const grass=plant==='grass',tall=plant==='maize'||plant==='tobacco'
  const focus=grass&&small?.46:tall&&!small?.879:small?.53:.793
  const range=Math.max(1,.95/camera.aspect)*(motion==='jump'?1.335:duo?grade?1.56:1.28:1)
  if(leaves){
    const yaw=.42+pos.x*.32+(top?Math.PI:0)
    camera.position.set(.84*Math.sin(yaw),.88,.84*Math.cos(yaw))
    camera.lookAt(0,plant==='maize'?.98:.78,0)
    camera.fov=61
  }else if(top){
    camera.position.set(duo?0:pos.x*.4,range*(tall?5.03:4.15),.76)
    camera.lookAt(duo?0:pos.x*.4,.5,.005)
    camera.fov=46
  }else{
    camera.position.set(duo?-1.27:pos.x*.565-.33,duo?2.08:range*(grass&&!small?1.78:grass?1.17:tall?1.61:1.726),
      range*(small?2.49:tall?2.98:2.864))
    camera.lookAt(duo?0:pos.x*.626,focus+(motion==='jump'?.49:0),.006)
    camera.fov=tall?48:46
  }
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

// A gold inlay makes both the sphere's rotation and the contact edge legible.
function model(){
  const geo=small?new T.SphereGeometry(radius,72,48):new T.CapsuleGeometry(radius,height-2*radius,12,48)
  const mat=new T.MeshStandardNodeMaterial()
  const p=positionGeometry,y=p.y.add(sin(p.x.mul(4.5).sub(p.z.mul(1.09))).mul(.046))
  const line=(d,width)=>{
    const aa=max(.0004,fwidth(d).mul(.56))
    return smoothstep(float(width).sub(aa),float(width).add(aa),abs(d)).oneMinus()
  }
  const main=small?p.y.add(p.x.mul(p.x).sub(p.z.mul(p.z)).mul(.72)):y.sub(.469)
  const cross=small?p.x.mul(.83).add(p.z.mul(.53)).add(p.y.mul(p.z)).sub(.042):y.add(.498)
  const band=max(max(line(main,small?.008:.013),line(main.sub(small?.025:.046),.004)),line(cross,.007))
  mat.colorNode=mix(vec3(.827,.765,.625),vec3(.69,.362,.048),band)
  mat.metalnessNode=band.mul(.41)
  mat.roughnessNode=band.mul(-.164).add(.45)
  const actor=new T.Mesh(geo,mat)
  actor.renderOrder=-2
  const shell=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x9cbbb2,side:T.BackSide,depthWrite:false,depthTest:false}))
  shell.scale.set(1.012,1.005,1.012);shell.renderOrder=-5
  const inner=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x263933,depthWrite:false,depthTest:false}))
  inner.renderOrder=-4;shell.add(inner);inner.scale.set(1/1.012,1/1.005,1/1.012)
  return {actor,shell}
}

// Only the inspection view runs these fragment tests. Ignore the first
// 5 mm of the surface and measure the current body, excluding the trail.
function inspectionMaterial(positionNode,centres){
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide,fog:false,depthTest:leaves,depthWrite:leaves})
  m.positionNode=positionNode
  if(leaves){
    const root=varying(attribute('root','vec4'))
    const color=root.x.lessThan(0).select(vec3(.98,.35,.069),vec3(.055,.75,.66))
    m.fragmentNode=vec4(color.mul(abs(normalView.z).mul(.73).add(.27)),1)
  }else{
    m.fragmentNode=Fn(()=>{
      const hit=varying(positionWorld,'vProbeWorld').setInterpolation('perspective','centroid')
      const distances=centres.map(centre=>{
        const d=hit.sub(centre)
        const dy=d.y.sub(clamp(d.y,radius,height-radius))
        return dot(d.xz,d.xz).add(dy.mul(dy))
      })
      const inner=radius-.005
      distances.reduce((a,b)=>a.min(b)).greaterThanEqual(inner*inner).discard()
      return vec4(1,.052,.003,1)
    })()
  }
  return m
}

function plot(improved){
  const scene=new T.Scene(),centres=bodies.map(()=>uniform(new T.Vector3()))
  scene.fog=new T.FogExp2(haze,leaves?.24:.063)
  const backdrop=skyMesh[Number(improved)]
  const hemi=new T.HemisphereLight(0xd9edff,0xffdbac,1.765)
  const light=new T.DirectionalLight(0xffe6be,3.281)
  light.position.set(-.84,1.21,.354)
  const rim=new T.DirectionalLight(0xffdf8e,1.58)
  rim.position.set(.409,.471,-1)
  scene.add(backdrop,hemi,light,rim)
  const [clearance,reach]=({grass:[.074,.604],spelt:[.119,.785],maize:[.232,1.38],tobacco:[.185,1.01]})[plant]
  const mask=still&&improved?createObstacleMask([{...fixedXZ,radius}],{clearance,reach}):null
  const atEdge=plant!=='grass'&&!q.has('dense')
  const edge=plant==='spelt'?.245:.084
  const densityAt=atEdge?(x,z)=>z>edge+.035*Math.sin(x*3.1)?0:mask?mask.densityAt(x,z):1:mask?.densityAt
  const options={extent:10,distance:11,seed:Number(q.get('seed'))||713,quality:q.has('eco')?0:1,
    castShadow:false,receiveShadow:false,densityAt,heightScaleAt:mask?.heightScaleAt,
    contacts:improved&&!still&&!leaves?controller:null,surfaceAt:grade?surfaceAt:null}
  if(leaves){
    options.leafSeparation=improved
    if(!q.has('dense')){
      const x=plant==='maize'?.208:.215
      options.roots=[{x:-x,z:0,variant:0,yaw:3.1},{x,z:0,variant:1,yaw:2.2}]
    }
  }
  const field=plant==='grass'?createGrass({...options,style:'meadow'}):createCrop({...options,species:plant})
  field.setConditions({maturity:plant==='spelt'?.828:plant==='maize'?.725:.53,wetness:.048})
  scene.add(field.group)
  const mat=new T.MeshLambertNodeMaterial()
  const ground=new T.Mesh(new T.PlaneGeometry(38,38).rotateX(-Math.PI/2),mat)
  if(grade){
    const p=ground.geometry.attributes.position
    for(let i=0;i<p.count;i++)p.setY(i,terrain(p.getX(i),p.getZ(i)))
    ground.geometry.computeVertexNormals()
  }
  let shadow=1
  for(const centre of centres){
    const dist=positionLocal.xz.sub(centre.xz)
    const shade=dist.sub(vec2(.318,-.214))
    const pin=smoothstep(.03,.318,dot(dist,dist)).mul(.66).add(.34)
    const soft=smoothstep(0,.68,dot(shade,shade)).mul(.427).add(.573)
    shadow=mix(pin.mul(soft),1,smoothstep(.04,1.294,centre.y.sub(positionLocal.y))).mul(shadow)
  }
  const tone=sin(positionLocal.x.mul(4.41).sub(sin(positionLocal.z.mul(1.97)))).mul(.052).add(.874)
  mat.colorNode=field.groundColorNode(positionLocal.xz).mul(shadow).mul(tone)
  scene.add(ground)
  const models=bodies.map(()=>{
    const pair=model()
    scene.add(pair.actor,pair.shell)
    return pair
  })
  const inspection=new Map(),normal=new Map()
  const response={x:0,z:0,y:0,radius:small?.746:.586,strength:1}
  function view(){
    for(let i=0;i<bodies.length;i++){
      const {actor,shell}=models[i]
      const b=controller.sample(i,bodies[i].sample)
      centres[i].value.set(b.x,b.y,b.z)
      actor.position.copy(centres[i].value);actor.position.y+=height*.5
      shell.position.copy(actor.position)
      if(small)actor.rotation.z=-pos.x/radius
      actor.visible=!xray;shell.visible=xray
    }
    backdrop.visible=ground.visible=!xray
    backdrop.position.copy(camera.position)
    if(!leaves){
      const p=centres[0].value
      response.x=p.x;response.y=p.y;response.z=p.z
    }
    field.update(camera,stageTime,.418,improved||still||leaves?null:response)
    for(const mesh of field.group.children){
      if(!mesh.geometry?.attributes.root)continue
      const m=normal.get(mesh.material)??mesh.material
      if(xray){
        if(!inspection.has(m)){
          const inside=inspectionMaterial(m.positionNode,centres)
          inspection.set(m,inside);normal.set(inside,m)
        }
        mesh.material=inspection.get(m)
      }else mesh.material=m
    }
    r.render(scene,camera)
  }
  function release(){
    for(const m of inspection.values())m.dispose()
    field.dispose()
    scene.remove(backdrop)
    for(const {actor,shell} of models){
      actor.geometry.dispose()
      actor.material.dispose();shell.material.dispose();shell.children[0].material.dispose()
    }
    mat.dispose()
    ground.geometry.dispose()
    scene.clear()
  }
  return {view,release}
}
function rebuild(){
  for(const s of scenes)s.release()
  small=motion==='roll';still=motion==='fixed';leaves=motion==='leaves'
  duo=motion==='pass'||motion==='slope'
  if(leaves&&plant!=='maize'&&plant!=='tobacco')plant='tobacco'
  grade=motion==='slope'?.85:0
  radius=small?.408:still?.365:.30
  height=small?radius*2:1.69
  controller=createPlantContacts({capacity:duo?2:1})
  bodies=Array.from({length:leaves?0:controller.capacity},(_,id)=>({
    id,radius,height,normal:[-grade,1,-grade*.22],sample:{}
  }))
  scenes=[plot(false),plot(true)]
  stageTime=still?1:duo?.54:.031
  hold=null;phaseOffset=0;first=true
  $('#walk').value=motion
  const destination=plant==='grass'?'look=0':'crop='+plant
  $('#field').href='./index.html?contacts&view=near&light=noon&'+destination+(leaves?'&leaves':'')+
    (q.has('gl')?'&gl':'')+(q.has('eco')?'&q=0':'')
  for(const el of buttons)el.setAttribute('aria-pressed',String(plant===el.dataset.plant))
  $('#nameA').textContent=still?'Unmasked roots':leaves?'Free growth':duo?'One contact point':'Point contact'
  $('#nameB').textContent=still?'Root clearance':leaves?'Leaf spacing':small?'Swept sphere':duo?'Two capsules':'Swept capsule'
  stage.classList.toggle('fixed',still)
  updateUI();request()
}
function updateUI(){
  $('#toggle').textContent=paused?'Play':'Pause'
  $('#camera').textContent=leaves?(top?'Front view':'Back view'):top?'Side view':'Top view'
  $('#mask').textContent=leaves?'Colors':'X-ray'
  $('#mask').setAttribute('aria-pressed',String(xray))
  $('#info').textContent=leaves?(xray?'Each color follows one plant.':'Drag to orbit · Colors identify each plant.'):
    xray?'Orange marks plant surfaces inside the body.':still?'Plot B leaves room at planting time.':
    grade?'41° slope · Drag to move both walkers.':'Drag to move · X-ray reveals intersections.'
}
const speed=()=>motion==='sprint'?5.91:small?2.15:1.62
function render(dt,reset=false){
  const x=hold??1.248*Math.sin((stageTime+phaseOffset)*speed()/1.248)
  const jump=motion==='jump'?1.04*Math.max(0,1-1.42*x*x):0
  pos.set(still?fixedXZ.x:x,jump,still?fixedXZ.z:0)
  for(const b of bodies){
    b.x=b.id?-pos.x:pos.x
    b.z=duo?(b.id?.312:-.312):pos.z
    b.y=terrain(b.x,b.z)+pos.y
    b.teleport=reset
  }
  controller.advance(dt,bodies)
  adjustCamera()
  r.setScissorTest(false)
  r.setClearColor(xray?0x0d1a17:haze,1)
  r.setViewport(0,0,w,h);r.clear()
  r.setScissorTest(true)
  for(let i=0;i<2;i++){
    const left=stacked?0:i*pw,bottom=stacked?i*ph:0
    r.setViewport(left,bottom,pw,ph)
    r.setScissor(left,bottom,pw,ph)
    scenes[i].view()
  }
  r.setScissorTest(false)
  first=false
  canvas.dataset.mode=motion
  canvas.dataset.plant=plant
  canvas.dataset.backend=gpu?'WebGPU':'WebGL 2'
  $('#status').hidden=true
}
function request(){
  if(!document.hidden&&!raf)raf=requestAnimationFrame(draw)
}
function draw(stamp){
  raf=0
  if(document.hidden)return
  const dt=previousStamp?(stamp-previousStamp)*.001:0
  if(previousStamp&&dt<1/(q.has('eco')?30:60)-.00039){request();return}
  previousStamp=stamp
  if(!paused&&hold==null)stageTime+=Math.min(.048,dt)
  const frozen=paused&&hold==null
  render(frozen?0:Math.min(dt,.048),first||(!frozen&&dt>.20))
  if(!paused&&hold==null)request()
}
function pause(){
  paused=!paused
  previousStamp=0;updateUI();request()
}
$('#toggle').onclick=pause
$('#mask').onclick=()=>{xray=!xray;updateUI();request()}
$('#camera').onclick=()=>{top=!top;updateUI();request()}
for(const el of buttons)el.onclick=()=>{
  if(plant===el.dataset.plant)return
  plant=el.dataset.plant
  if(leaves&&plant!=='maize'&&plant!=='tobacco')motion='walk'
  rebuild()
}
$('#walk').onchange=e=>{motion=e.target.value;rebuild()}
document.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!e.repeat&&!e.target.matches('button,select')){
    e.preventDefault();pause()
  }
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(raf);raf=0}
  else{previousStamp=0;request()}
})
function drag(e){
  const b=stage.getBoundingClientRect(),width=stacked?b.width:b.width*.5
  const offset=(e.clientX-b.x)/width
  hold=T.MathUtils.clamp((offset-Number(stage.dataset.side)-.5)*3.25,-1.248,1.248)
  request()
}
stage.onpointerdown=e=>{
  if(still||!e.isPrimary)return
  stage.setPointerCapture(e.pointerId)
  stage.dataset.side=String(stacked?0:Number(e.clientX>stage.getBoundingClientRect().width*.5))
  previousStamp=0
  drag(e)
}
stage.onpointermove=e=>{if(stage.hasPointerCapture(e.pointerId))drag(e)}
function release(e){
  if(hold==null||!e.isPrimary)return
  // Resume from the dragged position without resetting the wind clock.
  phaseOffset=Math.asin(hold/1.248)*1.248/speed()-stageTime
  hold=null;previousStamp=0;request()
}
stage.onpointerup=stage.onpointercancel=release
window.addEventListener('resize',resize)
resize();rebuild()
