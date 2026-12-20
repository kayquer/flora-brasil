import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {positionLocal,normalLocal,dot,uniform,vec3,mix,smoothstep} from 'three/tsl'
import {createSurfaceProxy} from 'flora-brasil'
import {surfacePrint,grainNormal} from '../src/surface-cover.js'
import HabitatWorker from './moss-worker.js?worker&inline'

const v=(...a)=>new T.Vector3(...a)
const cache=new Map()
export function habitat(site,seed){
  const id=site+'_'+seed
  if(cache.has(id))return cache.get(id)
  const task=new Promise((resolve,reject)=>{
    const worker=new HabitatWorker()
    worker.onerror=e=>{worker.terminate();reject(new Error(e.message||'Surface worker unavailable'))}
    worker.onmessage=({data})=>{
      worker.terminate()
      if(data.error)reject(new Error(data.error))
      else resolve(data)
    }
    worker.postMessage({site,seed})
  })
  cache.set(id,task)
  task.catch(()=>cache.delete(id))
  return task
}

export function substrate(data,site){
  const geometry=new T.BufferGeometry()
  for(const name of ['position','normal','color'])geometry.setAttribute(name,new T.BufferAttribute(data[name],3))
  geometry.setIndex(new T.BufferAttribute(data.index,1))
  const size=Math.sqrt(data.grain.length/4)
  const map=new T.DataTexture(data.grain,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true;map.anisotropy=4;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
  // Triplanar microstructure keeps the stone grain continuous around
  // breaks and joints. The same signal drives pigment and slope.
  const root=site==='root',wall=site==='wall'
  const p=positionLocal
  // Warp longitudinal bark ridges with the bends in the branch.
  const broad=root?vec3(p.x.mul(.93),p.y.add(p.x.mul(4.23).sin().mul(.07)).add(p.z.mul(.22)).mul(1.34),p.z.mul(1.195)):
    p.mul(wall?vec3(1.12,1.49,1.13):vec3(1.17))
  const macro=surfacePrint(map,broad,normalLocal)
  const micro=surfacePrint(map,broad.mul(root?vec3(3.35,2.38,1.62):vec3(4.23)),normalLocal)
  const vein=macro.sample.g.mul(root?.67:wall?.27:.431).add(micro.sample.g.mul(.224))
  const grit=macro.sample.r.sub(.512).add(micro.sample.r.sub(.5).mul(.497))
  const base=wall?vec3(.69,.754,.796):root?vec3(.83,.789,.751):vec3(.678,.752,.837)
  const grain=grit.mul(1.73).sub(vein.mul(.703))
  const mat=new T.MeshStandardNodeMaterial({roughness:.913,vertexColors:true})
  mat.colorNode=base.mul(grain.add(.948).max(.116))
  const slope=macro.slope.mul(root?1.99:wall?1.497:2.328).add(micro.slope.mul(1.853))
  mat.normalNode=grainNormal(slope)
  const mesh=new T.Mesh(geometry,mat)
  mesh.receiveShadow=mesh.castShadow=true
  mesh.name='Surface · '+site
  geometry.computeBoundingBox()
  mesh.position.y=-geometry.boundingBox.min.y
  return {mesh,display:mesh,dispose(){mesh.removeFromParent();geometry.dispose();mat.dispose();map.dispose()}}
}

function disposeTree(group){
  const seen=new Set()
  group.traverse(o=>{
    if(o.geometry)seen.add(o.geometry)
    if(!o.material)return
    for(const m of [o.material].flat()){
      seen.add(m)
      for(const item of Object.values(m))if(item?.isTexture)seen.add(item)
    }
  })
  for(const resource of seen)resource.dispose()
  group.removeFromParent()
}

// Keep the original appearance and use one invisible, position-only
// picker for all static primitives. The lab fits the study into two metres.
export async function localModel(file){
  if(!file?.name?.toLowerCase().endsWith('.glb'))throw new TypeError('Choose a self-contained .glb file.')
  const manager=new T.LoadingManager()
  manager.setURLModifier(url=>{
    if(/^(blob:|data:)/i.test(url))return url
    throw new Error('External files are disabled. Embed all assets in one GLB.')
  })
  if(file.size>134217728)throw new RangeError('Choose a GLB up to 128 MB.')
  const bytes=await file.arrayBuffer()
  if(bytes.byteLength<20||new DataView(bytes).getUint32(0,true)!==0x46546c67)throw new TypeError('Invalid binary glTF file.')
  const {scene}=await new GLTFLoader(manager).parseAsync(bytes,'')
  try{
    const display=new T.Group(),mesh=createSurfaceProxy(scene)
    scene.traverseVisible(o=>{
      if(o.isMesh)o.castShadow=o.receiveShadow=true
      if(o.isLight)o.visible=false
    })
    scene.add(mesh);display.add(scene)
    const box=mesh.geometry.boundingBox,size=box.getSize(v()),center=box.getCenter(v())
    const scale=2/Math.max(size.x,size.y,size.z)
    if(!Number.isFinite(scale))throw new Error('The model has zero size.')
    display.position.set(-center.x,-box.min.y,-center.z).multiplyScalar(scale)
    display.scale.setScalar(scale)
    return {display,mesh,scale,dispose(){disposeTree(display)}}
  }catch(e){disposeTree(scene);throw e}
}

export function studio(renderer,scene,eco){
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const hemi=new T.HemisphereLight(0xd0e7fd,0xe1b691,1.533)
  const sun=new T.DirectionalLight(0xffe6bc,4.087)
  sun.position.set(-2.506,3.913,1.726)
  sun.target.position.set(0,.43,0)
  sun.castShadow=true;sun.shadow.mapSize.setScalar(eco?1024:2048)
  const span=1.856
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.07,far:10})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.radius=9.4;sun.shadow.bias=-.00015;sun.shadow.normalBias=.00164
  sun.shadow.autoUpdate=false
  const rim=new T.DirectionalLight(0xf7fbba,3.236)
  rim.position.set(1.34,.916,-1.84)
  const ambient=new T.DirectionalLight(0xbbd8fa,.562)
  ambient.position.set(.9,.057,.59)
  scene.add(sun,sun.target,rim,hemi,ambient)
  const fog=new T.Color(0x839d98)
  scene.background=fog;scene.fog=new T.FogExp2(fog,.036)
  const mat=new T.MeshStandardNodeMaterial({roughness:.976})
  const point=positionLocal.xz
  const size=uniform(new T.Vector2(.68,.56))
  const ground=point.div(size),dist=dot(ground,ground)
  const shadow=smoothstep(.086,1.72,dist).mul(.84).add(.16)
  const light=dot(point,point).mul(-.12).exp()
  const color=mix(vec3(.045,.078,.073),vec3(.159,.205,.168),light)
  mat.colorNode=color.mul(shadow)
  const floor=new T.Mesh(new T.PlaneGeometry(90,90).rotateX(-Math.PI/2),mat)
  floor.position.y=-.007;floor.receiveShadow=true
  scene.add(floor)
  return function refresh(metrics,shade){
    size.value.set(Math.max(.12,metrics.x*.514),Math.max(.12,metrics.z*.52))
    hemi.intensity=1.724-.292*shade
    sun.intensity=5.266-2.37*shade
    rim.intensity=3.817-1.026*shade
    sun.shadow.needsUpdate=true
  }
}
