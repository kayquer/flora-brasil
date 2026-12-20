import * as T from 'three/webgpu'
import {plantCatalog} from 'flora-brasil'
import {uniform,vec3,positionWorld,normalWorldGeometry,cameraPosition,normalize,length,dot,mix,smoothstep,fog} from 'three/tsl'
import {labBackdrop} from './horizon.js'
import {habitats} from './stages.js'
import {gardenViews} from './garden.js'

// Distances are in metres. A short forest sightline uses the same
// directional light and horizon colours for open sky and surface haze.
function woodlandAir(){
  const direction=uniform(new T.Vector3()),sunlight=uniform(new T.Color())
  const horizon=uniform(new T.Color()),sky=uniform(new T.Color())
  const directionColor=ray=>{
    const f=dot(ray,direction).saturate(),f2=f.mul(f),f4=f2.mul(f2)
    const glow=f4.mul(.29).add(f4.mul(f4).mul(.64))
    const air=mix(horizon,sky,smoothstep(-.031,.81,ray.y))
    return air.add(sunlight.mul(glow))
  }
  const segment=positionWorld.sub(cameraPosition)
  const ray=normalize(segment),range=length(segment)
  const rise=smoothstep(.02,5.9,positionWorld.y.add(cameraPosition.y).mul(.5))
  const depth=range.sub(1.86).max(0).mul(mix(.079,.054,rise))
  const haze=depth.mul(depth).negate().exp().oneMinus()
  const edge=smoothstep(7.7,21.6,range)
  const source=directionColor(ray).mul(mix(vec3(.41,.59,.65),vec3(1),edge))
  return {fog:fog(source,haze),sky:directionColor(normalize(normalWorldGeometry)),
    update(sun,mode){
      direction.value.copy(sun.position).sub(sun.target.position).normalize()
      sunlight.value.copy(sun.color).multiplyScalar(sun.intensity*.184)
      horizon.value.set(mode==='sunset'?0xa37e64:mode==='cloud'?0x98b0aa:0x84b7ae)
      sky.value.set(mode==='sunset'?0xeac78c:mode==='cloud'?0xc5d5cd:0xaed1c5)
    }}
}

export async function createDisplay(container,gl){
  const renderer=new T.WebGPURenderer({antialias:true,forceWebGL:gl})
  const canvas=renderer.domElement
  container.prepend(canvas)
  await renderer.init()
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.006,96)
  const backdrop=labBackdrop(),sky=backdrop(0)
  const fill=new T.HemisphereLight(),sun=new T.DirectionalLight()
  scene.add(sky,fill,sun,sun.target)
  sun.shadow.autoUpdate=false
  sun.shadow.mapSize.set(1536,1536)
  sun.shadow.radius=1.5
  sun.shadow.bias=-.00015
  const focus=new T.Vector3(),eye=new T.Vector3()
  const orbit=new T.Spherical(),home=new T.Spherical()
  let forestAir
  let key='',specimen=false,quality=1,subject=null,guiding=false,garden='garden'
  const settings={
    noon:[0xd2ecff,0xffe8bc,2.06,0xfff1d4,4.14,0xaecbca],
    sunset:[0xb8d3f0,0xf5c9ad,1.91,0xffc475,4.35,0xdbbc8e],
    cloud:[0xdce9fe,0xdedbc3,2.88,0xfff5e1,1.03,0xb1c3ba]
  }
  function light(mode){
    const evening=mode==='sunset',wall=key==='gateway'||key==='windowBox'||key==='formal'
    let [zenith,soil,skyStrength,keyColor,intensity,mist]=settings[mode]
    const kitchen=specimen&&plantCatalog[key].profile.harvest
    if(specimen){
      skyStrength*=kitchen?.864:.79;intensity*=kitchen?.802:.68
      mist=kitchen?(evening?0xd9b690:0x9eb5ac):0xc4c9ad
    }
    const wide=key==='wetland'||key==='backwater'||key==='pond'||key==='shallows',woods=key==='woodland'||key==='springWood'
    const range=specimen?7:habitats[key].range
    const forest=key==='primeval'
    const bed=!specimen&&!!habitats[key]?.views&&key!=='primeval'
    if(bed){
      const cross=habitats[key].cutaway
      soil=evening?0xffb875:cross?0xf9cb9c:0xffddb5
      zenith=mode==='cloud'?0xe6f6fe:evening?0xbdcff5:0xc2e8ff
      skyStrength*=cross?1.01:.938;intensity*=cross?.913:1.168
      keyColor=evening?0xffb25f:mode==='cloud'?0xfff8ec:0xffe0aa
      mist=evening?0xedbb88:mode==='cloud'?0xbbcdbd:key==='fruitGarden'?0xabbc8b:0xc6d4a9
    }
    if(forest){
      zenith=mode==='cloud'?0xc5ddfa:0x98dae9
      soil=evening?0xffab68:0xc4c89e
      skyStrength*=.69
      keyColor=evening?0xffb05b:0xffdf96
      intensity*=1.55
    }
    if(key==='formal')mist=evening?0xe4c89e:mode==='cloud'?0xcbd6cf:0xd9dfd0
    scene.background=new T.Color(specimen||key==='formal'||forest?mist:evening?0x998e88:0x91b4ca)
    scene.fog=new T.Fog(woods?0x8e9b71:mist,specimen?3.9:wall?6.6:range*.29,specimen?8:wall?17:range*(wide?1.18:.977))
    scene.fogNode=null;scene.backgroundNode=null
    if(bed){
      const high=new T.Color(mode==='sunset'?0xa69587:mode==='cloud'?0xc1d5cd:0x96bfc3)
      const fade=smoothstep(-.012,.534,normalize(normalWorldGeometry).y)
      scene.backgroundNode=mix(vec3(...new T.Color(mist).toArray()),vec3(...high.toArray()),fade)
    }
    backdrop.paint(mode)
    sky.visible=!specimen&&key!=='formal'&&!forest&&!bed
    fill.color.set(zenith);fill.groundColor.set(soil)
    fill.intensity=woods?skyStrength*.81:skyStrength
    sun.color.set(keyColor);sun.intensity=woods?intensity*.89:intensity
    const radius=specimen?1.58:habitats[key].shadow
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.06,far:36})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias=radius*(specimen?.0023:.0016)
    sun.shadow.intensity=mode==='cloud'?.37:forest?.93:bed?.867:.76
    sun.shadow.radius=bed?garden==='overhead'?1.5:2.87:specimen?2.36:1.5
    sun.castShadow=quality===1||specimen
    sun.target.position.copy(focus)
    const z=specimen?.77:key==='formal'?.41:bed&&!evening?.47:wall?.65:evening?-.85:-.39
    if(forest)sun.position.set(evening?.067:.62,evening?.375:1.24,-1)
    else if(bed&&habitats[key].cutaway&&garden!=='overhead')sun.position.set(evening?-.82:-.46,evening?.38:.739,1.065)
    else if(kitchen)sun.position.set(-.873,evening?.47:.82,evening?-.538:.341)
    else if(bed&&!evening)sun.position.set(-.743,.947,.584)
    else sun.position.set(evening?-.82:-.68,evening?.47:1.04,z)
    sun.position.normalize().multiplyScalar(15).add(focus)
    if(forest){
      forestAir??=woodlandAir()
      forestAir.update(sun,mode)
      scene.fog=null;scene.fogNode=forestAir.fog;scene.backgroundNode=forestAir.sky
    }
    sun.shadow.needsUpdate=true
  }
  function place(){
    const mobile=camera.aspect<.87
    if(guiding){
      const slope=Math.tan(camera.fov*Math.PI/360)
      const usable=Math.max(.48,1-(mobile?218:178)/innerHeight)
      const distance=Math.max(1.76/(slope*usable),2.02/(slope*camera.aspect))
      camera.position.set(.35,1.58,distance)
      camera.lookAt(.35,1.58,0)
      camera.updateMatrixWorld()
      sky.position.copy(camera.position)
      scene.fog.near=distance+1;scene.fog.far=distance+8
      sun.shadow.needsUpdate=true
      return
    }
    const gardenScale=garden==='above'?Math.max(1,.933/camera.aspect):garden==='garden'?1.08:1.28
    const topView=!specimen&&garden==='overhead'
    const amount=topView?(mobile?Math.max(innerHeight<720?1.52:1.393,.598/camera.aspect):Math.max(1.061,1.458/camera.aspect)):key==='primeval'?1:mobile&&key==='formal'?gardenScale:mobile&&!specimen?(key==='gateway'?1.42:key==='windowBox'?Math.max(1,1.31/(camera.aspect*home.radius)):1.12):1
    camera.position.setFromSpherical(orbit).multiplyScalar(amount)
    if(topView&&mobile)camera.position.applyAxisAngle(camera.up,Math.PI*.475)
    // On a phone, look along the lily bed so both blooms fit vertically.
    if(key==='formal'&&garden==='garden'&&mobile)camera.position.x-=.21
    if(key==='pond')camera.position.applyAxisAngle(camera.up,-.87*(1-T.MathUtils.smoothstep(camera.aspect,.56,1.02)))
    camera.position.add(focus)
    if(specimen&&scene.fog){
      scene.fog.near=orbit.radius+1
      scene.fog.far=orbit.radius+5
    }else if((key==='gateway'||key==='windowBox'||key==='formal')&&scene.fog){
      scene.fog.near=orbit.radius*amount+1
      scene.fog.far=orbit.radius*amount+9
    }else if(habitats[key]?.views&&scene.fog){
      scene.fog.near=orbit.radius*amount+.41
      scene.fog.far=orbit.radius*amount+5.73
    }else if(habitats[key]?.wide&&scene.fog){
      const range=habitats[key].range,view=orbit.radius*amount
      scene.fog.near=Math.max(view+.31,range*.24)
      scene.fog.far=Math.max(view+3.4,range*.932)
    }
    if(key==='formal'&&garden==='garden'&&mobile)camera.lookAt(.06,1.18,.326)
    else camera.lookAt(focus)
    camera.updateMatrixWorld()
    sky.position.copy(camera.position)
    sun.shadow.needsUpdate=true
  }
  // Fit the projected silhouette, including perspective depth. A wide
  // rosette and a thin spike then share the available space on a phone.
  // This scan only runs when a specimen or the viewport changes.
  function frameSpecimen(mesh){
    subject=mesh
    if(!subject)return
    const ratio=orbit.radius/home.radius
    const back=new T.Vector3().setFromSpherical(home).normalize()
    const right=new T.Vector3().crossVectors(camera.up,back).normalize()
    const up=new T.Vector3().crossVectors(back,right)
    const v=new T.Vector3(),attr=mesh.geometry.attributes.position
    const slope=Math.tan(camera.fov*Math.PI/360)
    const narrow=camera.aspect<.87
    const xLimit=slope*camera.aspect*(narrow?.858:.747)
    const yLimit=slope*(narrow?.419:innerHeight<480?.485:.583)
    let reach=1.4
    mesh.updateWorldMatrix(true,false)
    for(let i=0;i<attr.count;i++){
      v.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld)
      reach=Math.max(reach,v.dot(back)+Math.abs(v.dot(right))/xLimit,v.dot(back)+Math.abs(v.dot(up))/yLimit)
    }
    home.radius=reach*1.025
    orbit.radius=home.radius*ratio
    place()
  }
  function resize(){
    camera.aspect=innerWidth/innerHeight
    const view=habitats[key]?.views?.[garden]
    const mobile=camera.aspect<.87
    const topView=!specimen&&garden==='overhead'
    const closeBed=!specimen&&view?.portraitLens!=null
    const portrait=mobile&&closeBed?1-T.MathUtils.smoothstep(camera.aspect,.5,.87):0
    const lens=view?.lens??36
    camera.fov=specimen?33:topView&&mobile?64:
      closeBed?T.MathUtils.lerp(lens,view.portraitLens,portrait):
      camera.aspect<.86?(key==='primeval'?69:43):lens
    // Reserve room for the bottom controls without tilting the plant.
    camera.clearViewOffset()
    const climbing=closeBed&&garden==='climbing'&&!mobile
    const offset=guiding?-.018:climbing&&innerHeight<625?.022:closeBed?
      (mobile?(innerHeight<700?.193:.162):innerHeight<615?.131:.066):topView?(mobile?.154:.087):
      key==='primeval'?(mobile?.13:.028):key==='formal'?(mobile?.134:garden==='above'?.093:.049):
      specimen?(mobile?.142:.087):mobile?.065:.024
    // Only measure the panel on a preset change or resize. The same
    // projection is used for picking and drawing the crop.
    let x=portrait?Math.round(innerWidth*view.shift*portrait):0
    camera.zoom=1
    if(closeBed&&!mobile&&view.rightExtent){
      const panel=document.querySelector('.controls')?.getBoundingClientRect()
      if(panel?.left>innerWidth*.5){
        camera.zoom=T.MathUtils.clamp((panel.left-72)/innerHeight,.68,1)
        const edge=innerWidth*.5+view.rightExtent*innerHeight*camera.zoom
        x=Math.round(T.MathUtils.clamp(edge-panel.left+22,0,innerHeight*.34))
      }
    }
    camera.setViewOffset(innerWidth,innerHeight,x,Math.round(innerHeight*offset),innerWidth,innerHeight)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(quality?1.5:1,devicePixelRatio))
    renderer.setSize(innerWidth,innerHeight,false)
    if(subject)frameSpecimen(subject)
    else place()
  }
  function setup(view,q,mode,mesh,preset='garden'){
    guiding=false
    garden=preset
    subject=mesh??null
    key=view;specimen=!Object.hasOwn(habitats,key);quality=q
    if(specimen){
      const floating=plantCatalog[view].profile.floating
      const flat=['cabbage','strawberry','pumpkin','whiteClover','plantain','daisy','dandelion','stonecrop','wallFern','woodFern','lawn','redClover'].includes(view)
      const facing=['houseVine','climbingRose','virginiaCreeper','ivy','bostonIvy','honeysuckle','clematis','trailingPelargonium'].includes(view)
      focus.set(0,0,0)
      eye.set(facing?.52:.81,floating?2.2:flat?1.46:facing?.17:.48,floating?1.61:flat?1.94:facing?2.77:2.33)
    }else{
      const position=key==='formal'?gardenViews[garden]:habitats[key].views?.[garden]??habitats[key]
      focus.fromArray(position.target)
      eye.fromArray(position.eye)
    }
    home.setFromVector3(eye.sub(focus))
    orbit.copy(home)
    light(mode);resize()
  }
  function drag(dx,dy,zoom=1){
    if(guiding)return
    const wall=key==='gateway'||key==='windowBox'
    orbit.theta-=dx*.006
    if(wall)orbit.theta=T.MathUtils.clamp(orbit.theta,-.91,.91)
    orbit.phi=T.MathUtils.clamp(orbit.phi+dy*.004,key==='formal'?.017:.148,wall?1.71:key==='primeval'?1.945:1.506)
    orbit.radius=T.MathUtils.clamp(orbit.radius*zoom,home.radius*(wall?.37:.285),Math.max(home.radius*(wall?1.17:1.89),habitats[key]?.wide??0))
    place()
  }
  function draw(){
    renderer.render(scene,camera)
    const stats=renderer.info.render
    Object.assign(canvas.dataset,{calls:stats.drawCalls,triangles:stats.triangles})
    canvas.dataset.backend=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
  }
  return {renderer,scene,camera,canvas,setup,draw,drag,light(mode){light(mode);place()},resize,frameSpecimen,
    range:()=>camera.position.distanceTo(focus),
    distance(active){
      orbit.copy(home)
      if(active&&habitats[key]?.wide){
        orbit.radius=habitats[key].wide
        orbit.phi=key==='vineFloor'?1.28:key==='pond'||key==='shallows'?.94:key==='cottage'?1.12:1.32
      }
      place()
    },
    editPath(active){guiding=active;resize()},
    invalidateShadow(){sun.shadow.needsUpdate=true},
    reset(){orbit.copy(home);place()}}
}
