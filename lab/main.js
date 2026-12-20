import {cropSets,families} from './crop-sets.js'
import * as T from 'three/webgpu'
import {positionLocal} from 'three/tsl'
import {labBackdrop} from './horizon.js'
import {createGrass,createCrop,createPlantContacts,createHopYard,cropProfiles,createBiome,biomeProfiles,arableProfiles,vineyardProfile,vineyardLayout} from 'flora-brasil'
import {labHeight,flowerStrip,vineRows,locateEar,locateSunflower,locateBloom,observationRow} from './plots.js'
import {createTuning} from './tuning.js'
import {controls} from './controls.js'

const $=s=>document.querySelector(s), query=new URLSearchParams(location.search)
// Optional long-sightline study. Only the terrain under the current
// camera window needs a mesh, even for a square kilometre of planting.
const wide=query.has('wide')
const heightAt=wide?(x,z)=>.60*Math.sin(.28*x+.125*z)+.27*Math.cos(.32*z-.16*x)
  -.0045*Math.max(0,Math.hypot(x,z)-36)**2:labHeight
const bench=query.has('bench')
const contacts=query.has('contacts')?createPlantContacts():null
const walker=contacts?[{x:0,y:0,z:0,height:1.7,radius:.29,normal:new T.Vector3()}]:null
const renderer=new T.WebGPURenderer({antialias:true,forceWebGL:query.has('gl'),trackTimestamp:bench})
let timingPending=false
const canvas=renderer.domElement, data=canvas.dataset
$('main').append(canvas)
await renderer.init()
const backend=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.autoClear=false
renderer.info.autoReset=false
const camera=new T.PerspectiveCamera(54,1,.025,110)
const seed=Number(query.get('seed')??713)
const training=$('#training')
training.value=['y','lyre'].includes(query.get('training'))?query.get('training'):'arch'
training.onchange=()=>{tuning.selectPlot(habitat,true);rebuild();frameView(true)}
const cropLabels=Object.fromEntries(Object.entries(cropProfiles).map(([k,p])=>
  [k,p.label??k[0].toUpperCase()+k.slice(1)]))
Object.assign(cropLabels,{vineyard:'Vineyard',potato:'Potatoes',beet:'Sugar beet',sunflower:'Sunflowers',
  jerusalemArtichoke:'Sunchoke',foxtailMillet:'Foxtail millet',stubble:'Stubble'})
for(const [i,title] of families.entries())$('#cropPage').add(new Option(title,String(i+1)))
let page=cropSets.findIndex(keys=>keys.includes(query.get('crop')))
if(page<0)page=cropSets[+query.get('crops')-1]?+query.get('crops')-1:0
if(query.get('view')==='cob')page=0
let species=cropSets[page]
const biomes={margin:'Flower strip',meadow:'Summer meadow',dry:'Dry grassland',floodplain:'Floodplain',reeds:'Reed bed',
  thicket:'Bramble edge',tracks:'Field tracks',garden:'Cottage garden'}
const farm=key=>Object.hasOwn(arableProfiles,key)
let habitat=Object.hasOwn(biomes,query.get('biome'))||farm(query.get('biome'))?query.get('biome'):'margin'
const names={grass:['Wild Meadow','Painterly','Lawn'],crops:species.map(key=>cropLabels[key]),margin:['Flower strip']}
let collection=['look','grass','strip','even','clump','clumping'].some(k=>query.has(k))&&!query.has('crop')?'grass':'crops'
if(query.has('margin')||query.has('biome'))collection='margin'
if(query.get('view')==='cob')collection='crops'
let solo=collection==='grass'?Number(query.get('look')??-1):species.indexOf(query.get('crop'))
if(query.get('view')==='cob')solo=0
if(collection==='margin')solo=-1
if(!Number.isInteger(solo)||!names[collection][solo])solo=-1
let quality=Number(query.get('q')!=='0')
let paused=query.has('pause'), debug=false, time=0, last=0, frame=0, stamp=0, samples=0
let press=0,dirty=true,rate=0
const tuning=createTuning({query,collection,habitat,cropAt:i=>species[i],initialVine:collection==='crops'&&species[solo]==='vineyard',rebuild,requestRender,play:()=>setPaused(false)})
Object.assign(data,{hiddenStops:0,skippedByCap:0,singleFrames:0,rebuilds:0})
const nav=controls(camera,canvas,requestRender,heightAt)
const startView=['near','far'].includes(query.get('view'))?query.get('view'):
  ['training','head'].includes(query.get('view'))&&species[solo]==='vineyard'?query.get('view'):'design'
let view=startView,vineZoom=1
const borderView=()=>collection==='margin'&&(habitat==='garden'||habitat==='thicket')
const closeVine=()=>view==='training'||view==='head'
const narrow=matchMedia('(max-aspect-ratio: 4/5)')
narrow.addEventListener('change',()=>{
  if(view==='near'&&(species[solo]==='sunflower'||borderView())||closeVine())frameView(true)
})
function frameView(instant=false){
  contacts?.clear()
  const near=view==='near',far=view==='far'
  const custom=(camera,target)=>nav.view({camera,target,duration:near?.56:.71},instant)
  if(wide&&far&&(collection==='margin'&&habitat!=='margin'||solo>=0))return custom([0,5.25,4.7],[.37,.55,-6.2])
  if(collection==='margin'&&farm(habitat)){
    const h=biomeProfiles[habitat].height
    if(habitat==='palatinate')return far?custom([5.61,7.86,8.35],[-.38,.73,.11]):
      near?custom([2.11,1.51,4.12],[1.41,1.17,2.58]):custom([2.24,2.56,6.52],[-.56,1.02,1.3])
    if(habitat==='fallow'&&!far)return near?custom([-.41,1.71,4.35],[.06,1.12,2.77]):custom([.57,2.02,5.69],[-.32,.81,1.11])
    if(habitat==='aftermath')return far?custom([5.73,6.53,7.84],[.23,.1,-.28]):
      near?custom([1.97,.49,4.13],[2.65,.21,2.89]):custom([3.97,1.27,5.1],[2.12,.22,.52])
    if(!far)return near?custom([.19,h*1.12+.08,3.8],[.34,h*.68,2.68]):custom([1.28,h+.57,5.11],[-.36,h*.64,1.37])
  }
  if(far&&borderView())return custom([3.35,6.2,6.93],[.62,.24,2.85])
  if(far&&collection==='margin'&&habitat==='tracks')return custom([1.62,5.25,7.4],[-.12,.19,2.83])
  if(near&&borderView()){
    const w=worlds[0],berry=habitat==='thicket'
    if(w.field?.group.name==='Biome · '+habitat){
      w.flower??=locateBloom(w.field,berry?'bramble':'hollyhock',berry&&tuning.conditions.maturity>.64)
      const focus=w.flower
      if(focus){
        const {x,y,z}=focus
        const reach=(berry?.159:.412)*focus.scale*(narrow.matches?1.37:1)
        const px=x-.19*reach,pz=z+.94*reach,py=y+reach*(berry?.62:.41)
        return nav.view({limit:22,camera:[px,py-heightAt(px,pz),pz],
          target:[x+.023*reach,y-(berry?.005:.024)-heightAt(x,z),z],duration:0},true)
      }
    }
  }
  if(!far&&collection==='margin'&&habitat!=='margin'){
    if(habitat==='tracks')return near?
      custom([-.42,.78,3.98],[-.24,.15,2.48]):custom([.61,1.85,5.95],[-.38,.26,1.23])
    if(habitat==='thicket')return near?
      custom([-1.17,1.05,3.71],[.18,.85,2.87]):custom([-2.21,1.48,5.63],[.21,.77,1.37])
    if(habitat==='garden')return near?
      custom([-.91,1.55,3.41],[.55,1.41,2.33]):custom([-2.05,1.41,5.3],[.41,.93,1.8])
    if(habitat==='floodplain')return near?
      custom([-.85,.97,3.8],[-.42,.84,1.9]):custom([-1.42,1.76,5],[-.77,1.02,1.2])
    if(habitat==='reeds')return near?
      custom([-.29,1.88,4.35],[-.23,1.81,2.29]):custom([0,2.16,5],[0,1.56,1.2])
    return near?custom([.26,.91,4],[.42,.77,2.47]):custom([0,1.36,5],[0,.72,1.2])
  }
  if(!far&&collection==='crops'&&species[solo]==='vineyard'){
    const lyre=training.value==='lyre'
    const layout=vineyardLayout({training:training.value,...tuning.placement(solo)})
    const {rowSpacing:row,spacing:pitch,span:end}=layout
    const x=row*.5*(lyre?vineyardProfile.lyreRowSpacing/vineyardProfile.rowSpacing:1)
    if(view==='head'){
      // Sight along the first bay, compensating for grade and planting pitch.
      const z=training.value==='y'?pitch*.5:Math.max(.244,pitch*.145)
      const postX=lyre?x:x+.043
      const ground=T.MathUtils.lerp(heightAt(postX,0),heightAt(postX,end),z/end)
      const y=ground+layout.headHeight
      const range=narrow.matches?.58:.435
      const px=x-range*(lyre?.32:.84),pz=z+range*(lyre?.95:.54)
      return nav.view({camera:[px,y+.112-heightAt(px,pz),pz],
        target:[x,y-.012-heightAt(x,z),z],duration:0},true)
    }
    if(view==='training'){
      if(lyre)return nav.view({limit:21,camera:[x,1.57-heightAt(x,19.99),19.99],
        target:[x,.89-heightAt(x,17.2),17.2],duration:0},true)
      if(training.value==='y'){
        // Look out across the last row. Adjust the lens to frame a whole
        // bay on a wide screen without backing into the next canopy.
        const outer=(Math.floor(18/row+.5)-.5)*row
        const aspect=innerWidth/innerHeight
        const run=aspect>=1.43?end+.85:aspect>.86?pitch*1.83:pitch*1.14
        const reach=Math.min(row-.50,1.76)
        vineZoom=reach/Math.max(2.72,run/Math.max(.35,aspect))
        const z=aspect>=1.43?end*.5:pitch*.5
        const mid=T.MathUtils.lerp(heightAt(outer+.043,0),heightAt(outer+.043,end),z/end)
        const eyeX=outer-reach,eyeZ=z+.012*reach
        return nav.view({limit:34,camera:[eyeX,mid+.90-heightAt(eyeX,eyeZ),eyeZ],
          target:[outer,mid+.835-heightAt(outer,z),z],duration:0},true)
      }
      return nav.view({camera:[x-1.42,.96-heightAt(x-1.42,1.05),1.05],
        target:[x,1.01-heightAt(x,.23),.23],duration:0},true)
    }
    const fruit=x-(lyre?.48:.175)
    if(near){
      const eyeX=fruit-(lyre?.57:.48),focusY=lyre?.735:.997
      return custom([eyeX,focusY-.04-heightAt(eyeX,5.685),5.685],[fruit,focusY-heightAt(fruit,5.25),5.25])
    }
    return custom([0,1.25,4.8],[0,1.08,-1.7])
  }
  if(!far&&collection==='crops'&&species[solo]==='sunflower'){
    if(near){
      const world=worlds[solo]
      world.flower??=locateSunflower(world.field)
      if(world.flower){
        const {x,y,z,scale}=world.flower
        const reach=Math.max(.536,.515/Math.max(.35,innerWidth/innerHeight))*scale
        const dz=reach*.97,dx=reach*.04
        world.reach=reach
        return nav.view({limit:22,camera:[x+dx,y+.231*reach-heightAt(x+dx,z+dz),z+dz],
          target:[x,y-.012-heightAt(x,z),z],duration:0},true)
      }
    }
    return custom([.08,2.21,5],[0,1.66,1.47])
  }
  nav.view(collection==='crops'&&far?'rows':view,instant)
}
for(const button of document.querySelectorAll('[data-view]'))button.ariaPressed=String(button.dataset.view===startView)
const lighting={
  sunset:{sky:0xafceff, soil:0xd9bfaf, ambient:1.78, sun:0xffce88, power:4.15, direction:[.118,.17,-1], fog:0xc9a98c},
  noon:{sky:0xcdeaff, soil:0xffe6b5, ambient:1.94, sun:0xfff0d4, power:4.55, direction:[-.74,1.08,-.24], fog:0xb8ddef},
  cloud:{sky:0xdde9ff, soil:0xb6b9b1, ambient:3.35, sun:0xf5f9ff, power:.42, direction:[.28,.92,-.32], fog:0xa8b5b4}
}
const ground=(wide?new T.PlaneGeometry(50,50,268,268):
  new T.PlaneGeometry(42,42,216,216)).rotateX(-Math.PI/2)
const pos=ground.attributes.position
// Concentrate terrain samples on the playable area, extend the skirt into haze.
const stretch=wide?x=>x+Math.sign(x)*Math.max(0,Math.abs(x)-14)**2*.38:
  x=>x+Math.sign(x)*Math.max(0,Math.abs(x)-17)**3*.64
for(let i=0;i<pos.count;i++){
  const x=stretch(pos.getX(i)),z=stretch(pos.getZ(i))
  pos.setXYZ(i,x,heightAt(x,z),z)
}
ground.computeVertexNormals()
const createSky=labBackdrop()
const worlds=names.crops.map((_,i)=>{
  const scene=new T.Scene()
  scene.background=new T.Color(0x264e68)
  scene.fog=new T.FogExp2(0xe6a16b,.034)
  const skyLight=new T.HemisphereLight()
  const sun=new T.DirectionalLight()
  scene.add(skyLight,sun,sun.target)
  // Fit the near planting to one persistent ground shadow. Keep the
  // illumination independent from the lab's choice of sky texture.
  sun.shadow.autoUpdate=false
  sun.shadow.mapSize.set(1024,1024)
  const radius=wide?56:25
  Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.8,far:180})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00011
  sun.shadow.normalBias=wide?.056:.026
  sun.shadow.radius=wide?.85:1.15
  sun.shadow.intensity=.82
  const soil=new T.Mesh(ground,new T.MeshLambertNodeMaterial())
  const backdrop=createSky(0)
  scene.add(soil,backdrop)
  const label=document.createElement('section'),button=document.createElement('button')
  label.append(button)
  if(i===cropSets[0].indexOf('vineyard'))label.append(training)
  $('#labels').append(label)
  button.onclick=()=>{
    if(view==='cob'||closeVine())selectView('design',true)
    solo=solo===i?-1:i
    if(collection==='crops')tuning.selectPlot(habitat,species[solo]==='vineyard')
    resize()
    frameView(true)
  }
  return {scene,backdrop,label,button,skyLight,sun,soil,cam:camera.clone()}
})
function setLight(key){
  const preset=lighting[key]
  createSky.paint(key)
  for(const {scene,backdrop,skyLight,sun} of worlds){
    skyLight.color.set(preset.sky)
    skyLight.groundColor.set(preset.soil)
    skyLight.intensity=preset.ambient
    sun.color.set(preset.sun)
    sun.target.position.set(0,0,0)
    sun.position.fromArray(preset.direction).normalize().multiplyScalar(88)
    sun.shadow.needsUpdate=true
    sun.intensity=preset.power
    scene.background.set(key==='sunset'?0x596977:key==='noon'?0x4777ac:0x677784)
    scene.fog.color.set(wide?({noon:0x96c6cb,sunset:0xc39b78,cloud:0x889c99})[key]:preset.fog)
    scene.fog.density=key==='cloud'?.045:key==='noon'?(wide?.019:.0165):wide?.029:.032
  }
  requestRender()
}
// Find a real outside stalk with an ear facing the camera. The camera
// moves to the plant, so weather, soil, placement and shadows stay intact.
let cobScale=1
function focusCob(){
  const field=worlds[0].field
  const ear=locateEar(field,tuning.placement(0).rowSpacing)
  if(!ear){selectView('design',true);return}
  const {px,pz,cx,cz,y,scale}=ear
  cobScale=scale
  nav.view({limit:20,camera:[px,y+1.23*scale-heightAt(px,pz),pz],
    target:[cx,y+1.17*scale-heightAt(cx,cz),cz],duration:0},true)
}
function selectView(next,instant=false){
  const cut=instant||view==='cob'||closeVine()||view==='near'&&species[solo]==='sunflower'
  view=next
  document.body.classList.toggle('cob',view==='cob')
  for(const b of document.querySelectorAll('[data-view]'))b.ariaPressed=String(b.dataset.view===view)
  if(view==='cob'){
    solo=0
    resize()
    focusCob()
  }else frameView(cut)
  requestRender()
}
function prepare(w,i){
  const horizonTest=wide&&(collection==='margin'?habitat!=='margin':solo>=0)
  if(w.field&&horizonTest===w.horizonTest)return
  w.field?.dispose()
  w.flower=null
  w.horizonTest=horizonTest
  w.dayShade=quality===1&&(collection==='crops'&&['vineyard','potato','beet','sunflower','maize'].includes(species[i])||
    collection==='margin'&&borderView())
  const options={heightAt,quality,seed,contacts,castShadow:w.dayShade,...tuning.placement(i)}
  if(query.has('leaves')&&collection==='crops'&&['maize','tobacco'].includes(species[i]))options.leafSeparation=true
  if(collection==='crops'&&options.cultivation==='tramlines'&&!horizonTest)options.extent=10.6
  if(horizonTest)Object.assign(options,{extent:512,distance:52})
  if(collection==='crops'&&species[i]==='maize'){
    const inspect=observationRow(options.rowSpacing,options.density)
    options.densityAt=horizonTest?(x,z)=>z< -20?1:inspect(x,z):inspect
  }
  if(collection==='margin'){
    if((habitat==='garden'||habitat==='thicket')&&$('#layout').value==='edge'){
      options.edgeAt=(x,z)=>x+1.24-.41*Math.sin(.63*z+.32)-.22*Math.sin(z*.39-.65)
    }
    w.field=habitat==='margin'?flowerStrip(options):createBiome({...options,biome:habitat})
  }
  else if(collection==='grass')w.field=createGrass({...options,style:i})
  else if(species[i]==='vineyard'){
    if(training.value==='lyre')options.rowSpacing*=vineyardProfile.lyreRowSpacing/vineyardProfile.rowSpacing
    w.field=vineRows({...options,training:training.value})
  }
  else if(species[i]==='hops')w.field=createHopYard(options)
  else w.field=createCrop({...options,species:species[i]})
  if(w.dayShade)w.shadowView=new T.Matrix4()
  w.soil.material.dispose()
  w.soil.material=new T.MeshLambertNodeMaterial()
  w.soil.material.colorNode=w.field.groundColorNode(positionLocal.xz)
  w.scene.add(w.field.group)
}
for(const [key,name] of Object.entries(biomes)){
  const b=document.createElement('button')
  b.dataset.biome=key
  b.textContent=name
  b.onclick=()=>setBiome(key)
  $('#biomes').append(b)
  $('#biomeSelect').add(new Option(name,key))
}
for(const [key,{label}] of Object.entries(arableProfiles)){
  $('#biomeSelect').add(new Option(label,key))
  $('#farmSelect').add(new Option(label,key))
}
$('#farmSelect').onchange=$('#biomeSelect').onchange=e=>setBiome(e.target.value)
function setBiome(key){
  if(key===habitat)return
  habitat=key
  tuning.selectPlot(key)
  frameView(true)
  rebuild()
}
function rebuild(){
  document.body.classList.toggle('habitat',collection==='margin'&&habitat!=='margin')
  document.body.classList.toggle('border',collection==='margin'&&['garden','thicket'].includes(habitat))
  document.body.classList.toggle('band',collection==='margin'&&['margin','garden','thicket'].includes(habitat))
  document.body.classList.toggle('strip',collection==='margin'&&habitat==='margin')
  document.body.classList.toggle('margin',collection==='margin')
  data.biome=collection==='margin'?habitat:''
  $('#biomeSelect').value=habitat
  $('#farmSelect').value=farm(habitat)?habitat:''
  $('#farmSelect').classList.toggle('chosen',farm(habitat))
  for(const b of document.querySelectorAll('[data-biome]'))b.ariaPressed=String(b.dataset.biome===habitat)
  document.body.classList.toggle('crops',collection==='crops')
  document.body.classList.toggle('grass',collection==='grass')
  for(const b of document.querySelectorAll('[data-set]'))b.ariaPressed=String(b.dataset.set===collection)
  data.collection=collection
  $('#labels').hidden=collection==='margin'
  for(const [i,w] of worlds.entries()){
    w.field?.dispose()
    w.field=w.flower=null
    w.backdrop.material.color.set(collection==='grass'?([0xffffff,0xffeffe,0xfff8ef][i]??0xffffff):0xffffff)
  }
  data.rebuilds++
  rate=0
  resize()
  if(view==='cob')focusCob()
  if(closeVine()||view==='near'&&(borderView()||['vineyard','sunflower'].includes(species[solo])))frameView(true)
}
function resize(){
  const ratio=Math.min(devicePixelRatio,quality?1.5:1)
  const width=Math.floor(innerWidth*ratio),height=Math.floor(innerHeight*ratio)
  if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
  const plots=names[collection],grid=collection==='crops'&&solo<0&&innerWidth<1080
  const wide=grid&&innerWidth>=innerHeight*1.18
  const cols=solo>=0?1:grid?(wide?3:2):plots.length,rows=grid?(wide?2:3):1
  if(view==='training'&&training.value==='y')frameView(true)
  document.body.classList.toggle('single',solo>=0)
  document.body.classList.toggle('vineyard',collection==='crops'&&species[solo]==='vineyard')
  $('[data-view=cob]').hidden=page!==0||collection==='crops'&&solo>0
  $('#cropPage').hidden=solo>=0
  $('#cropPage').value=String(page+1)
  $('#cropPage').title=names.crops.join(' · ')
  data.cropPage=page+1
  data.training=training.value
  $('#labels').classList.toggle('grid',grid)
  $('#labels').classList.toggle('wide',wide)
  worlds.forEach((w,i)=>{
    w.label.hidden=!plots[i]
    w.label.classList.toggle('active',solo===i)
    w.button.textContent=solo===i?'← Compare all':plots[i]??''
    w.button.title=solo===i?'Show the full collection':'Focus on '+plots[i]
    if(!plots[i]||solo>=0&&solo!==i){w.rect=null;return}
    const col=i%cols,row=solo>=0?0:Math.floor(i/cols)
    const x=Math.round(width*col/cols),y=Math.round(height*row/rows)
    const dx=Math.round(width*(col+1)/cols)-x,dy=Math.round(height*(row+1)/rows)-y
    w.rect=[x,y,dx,dy]
    w.cam.aspect=dx/dy
    w.cam.updateProjectionMatrix()
    prepare(w,i)
  })
  data.crop=collection==='crops'&&solo>=0?species[solo]:''
  data.solo=solo
  requestRender()
}
$('#cropPage').onchange=e=>{
  page=Number(e.target.value)-1
  if(view==='cob')selectView('design',true)
  species=cropSets[page]
  names.crops=species.map(key=>cropLabels[key])
  solo=-1
  tuning.selectPlot(habitat)
  rebuild()
  frameView(true)
}
for(const button of document.querySelectorAll('[data-set]'))button.onclick=()=>{
  if(collection===button.dataset.set)return
  if(view==='cob'||closeVine())selectView('design',true)
  collection=button.dataset.set
  solo=-1
  tuning.switchTo(collection)
  frameView(true)
  rebuild()
}
function requestRender(){
  dirty=true
  if(!document.hidden) data.loopRunning=true
  if(!frame&&!document.hidden) frame=requestAnimationFrame(draw)
}
function draw(now){
  frame=0
  if(document.hidden)return
  const gap=now-last, cap=quality?60:30
  if(gap<1000/cap-.4){data.skippedByCap++;frame=requestAnimationFrame(draw);return}
  last=now
  const dt=Math.min(.05,gap*.001), moving=nav.update(dt)
  if(!paused) time+=dt
  else data.singleFrames++
  const {x,y,z}=camera.position,ground=heightAt(x,z),level=y-ground
  press=nav.walking&&level<1.8?1:Math.max(0,press-dt*1.7)
  const contact={x,z,strength:press}
  if(contacts){
    // Keep the walker's space while standing still. Selecting a camera
    // preset returns to an unoccupied plot for inspection.
    if((nav.walking||contacts.count)&&level<1.8){
      const actor=walker[0]
      if(!contacts.count||actor.x!==x||actor.z!==z){
        actor.normal.set(ground-heightAt(x+.01,z),.01,ground-heightAt(x,z+.01))
      }
      actor.x=x;actor.y=ground;actor.z=z
      actor.height=Math.max(.6,level+.12)
      contacts.advance(dt,walker)
    }else if(contacts.count)contacts.clear()
  }
  const changing=tuning.update(dt,paused)
  renderer.setScissorTest(false)
  renderer.clear()
  renderer.setScissorTest(true)
  renderer.info.reset()
  const started=bench?performance.now():0
  const close=T.MathUtils.clamp((1.05-level)/.51,0,1)
  for(const [i,w] of worlds.entries()){
    if(!w.rect)continue
    renderer.setViewport(...w.rect)
    renderer.setScissor(...w.rect)
    const {cam,field}=w
    const zoom=view==='training'&&training.value==='y'?vineZoom:1
    if(cam.zoom!==zoom){
      cam.zoom=zoom
      cam.updateProjectionMatrix()
    }
    cam.position.copy(camera.position)
    cam.quaternion.copy(camera.quaternion)
    if(view==='cob'){
      cam.position.y+=cobScale*1.17*(tuning.heightScale*Math.max(.2,tuning.growth)*(1-.083*tuning.conditions.drought)-1)
    }else if(collection==='margin'){
      if(habitat==='margin')cam.position.y+=.23-.055*close
      else if(view==='near'&&borderView()&&w.flower){
        const {x,z,rx,rz,h}=w.flower
        const size=tuning.heightScale,stage=tuning.growth
        const width=size*(.25+.75*T.MathUtils.smoothstep(stage,0,.64))
        cam.position.y+=h*(size*Math.max(.09,stage)*(1-.085*tuning.conditions.drought)-1)
        cam.position.x+=(x-rx)*(width-1)
        cam.position.z+=(z-rz)*(width-1)
      }else if(view!=='far')cam.position.y+=biomeProfiles[habitat].height*(tuning.heightScale*Math.max(.2,tuning.growth)-1)*.84
    }else if(collection==='crops'){
      if(species[i]==='vineyard'){
        if(view==='head')cam.position.y+=field.layout.headHeight*(tuning.heightScale-1)
        if(view==='training'&&training.value==='y')cam.position.y+=.826*(tuning.heightScale-1)
        if(solo<0){
          // In the narrow comparison panel, show the fruiting wall and the aisle.
          const side=tuning.placement(i).rowSpacing/vineyardProfile.rowSpacing
          cam.position.x+=Math.max(0,side*(training.value==='lyre'?1.6:1.125)
            -(training.value==='lyre'?.88:.455)-close*.16)*(1-T.MathUtils.smoothstep(level,1.3,3))
          if(view!=='far')cam.position.y+=.21+close*.37
          if(view==='design'){
            const fruit=1-T.MathUtils.smoothstep(cam.aspect,.36,.83)
            cam.position.x+=.113*fruit
            cam.position.y+=.03*fruit
            cam.rotateY(-.092*fruit)
          }
        }
      }else if(species[i]==='sunflower'&&solo>=0&&view!=='far'){
        const scale=tuning.heightScale*Math.max(.15,tuning.growth)
        if(view==='near'&&w.flower){
          const {bend,h}=w.flower,{x,z}=tuning.wind
          // Allow the flower to sway around its steady lean. Gusts never move the camera.
          const gain=cropProfiles.sunflower.flex*.51*bend*scale
          const strength=Math.hypot(x,z)
          const margin=T.MathUtils.smoothstep(strength,.69,1.8)*(narrow.matches?.43:.23)
          const extra=w.reach*(tuning.heightScale*(1+margin)-1)
          cam.position.x+=x*gain+extra*.04
          cam.position.z+=z*gain+extra*.97
          cam.position.y+=h*(scale*(1-.08*tuning.conditions.drought-.017*strength*strength)-1)+extra*.231
        }else cam.position.y+=1.79*(scale-1)
      }else{
        const h=cropProfiles[species[i]].height*tuning.heightScale
        if(species[i]==='hops'&&view!=='far'){
          const near=view==='near'
          const side=tuning.placement(i).rowSpacing*.5
          cam.position.x+=near?.22*side:.17
          cam.position.y+=(near?.432:.37)*h*tuning.growth
          cam.rotateY(near?-.98:-.22)
          cam.rotateX(near?.24:.25)
        }else cam.position.y+=Math.max(-.1,h*tuning.growth-.51)+close*h*.12
      }
    }
    contact.x=cam.position.x
    contact.z=cam.position.z
    tuning.apply(field,i)
    field.update(cam,time,tuning.wind,contact,debug)
    w.backdrop.position.copy(cam.position)
    w.backdrop.position.y-=Math.max(0,camera.position.y-1)*1.25
    const cast=w.dayShade&&(solo>=0||collection==='margin')&&$('#light').value==='noon'
    if(w.sun.castShadow!==cast){
      w.sun.castShadow=w.soil.receiveShadow=cast
      w.sun.shadow.needsUpdate=true
    }
    if(cast){
      const size=tuning.heightScale,stage=tuning.growth
      if(!w.shadowView.equals(cam.matrixWorld)||w.shadowHeight!==size||w.shadowGrowth!==stage){
        if(wide){
          // Track the local streaming window in small steps.
          const x=Math.round(cam.position.x/3.5)*3.5,z=Math.round(cam.position.z/3.5)*3.5
          w.sun.target.position.set(x,0,z)
          w.sun.position.fromArray(lighting.noon.direction).normalize().multiplyScalar(88).add(w.sun.target.position)
        }
        w.shadowView.copy(cam.matrixWorld)
        w.shadowHeight=size
        w.shadowGrowth=stage
        w.sun.shadow.needsUpdate=true
      }
    }
    renderer.render(w.scene,cam)
  }
  const {drawCalls:calls,triangles:tris}=renderer.info.render
  if(bench){
    data.submitMs=performance.now()-started
    data.rendered=Number(data.rendered||0)+1
    if(renderer.backend.trackTimestamp&&!timingPending){
      timingPending=true
      renderer.resolveTimestampsAsync().then(ms=>{
        data.gpuMs=ms
        data.samples=Number(data.samples||0)+1
      }).finally(()=>{timingPending=false})
    }
  }
  if(!$('output').hidden)$('output').hidden=true
  samples++
  if(now-stamp>650||dirty||!moving&&!changing){
    if(!paused&&samples>5&&now-stamp>650)rate=Math.round(samples*1000/(now-stamp))
    const status=paused?'Paused':!moving&&!changing?'Still':rate?Math.min(cap,rate)+' FPS':''
    $('#stats').textContent=[backend,status,(tris/1e6).toFixed(2)+' M △'].filter(Boolean).join(' · ')
    Object.assign(data,{calls,tris,backend,time,z:camera.position.z})
    samples=0;stamp=now
  }
  dirty=false
  data.loopRunning=changing||moving||press>0
  if(data.loopRunning==='true') frame=requestAnimationFrame(draw)
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    cancelAnimationFrame(frame);frame=0;data.hiddenStops++;data.loopRunning=false
  }else requestRender()
})
window.addEventListener('resize',resize)
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>selectView(b.dataset.view)
$('#pause').textContent=paused?'Resume':'Pause'
function setPaused(next){
  paused=next
  $('#pause').textContent=paused?'Resume':'Pause'
  requestRender()
}
$('#pause').onclick=()=>setPaused(!paused)
function diagnostics(mode){
  debug=mode||false
  $('#map').value=mode
  $('#debug').ariaPressed=String(!!debug)
  $('#legend').hidden=!debug
  const labels=mode==='surface'?['Wetness','Drought','Maturity']:mode==='normals'?['Normal X','Normal Y','Normal Z']:['Wind','Pigment','Contact']
  $('#legend').querySelectorAll('span').forEach((el,i)=>el.textContent=labels[i])
  requestRender()
}
$('#debug').onclick=()=>diagnostics(debug?'':'wind')
$('#map').onchange=e=>diagnostics(e.target.value)
$('#study').onclick=e=>{
  const active=solo<0?0:solo
  const url=new URL('./example.html',location.href)
  url.searchParams.set('plant',collection==='margin'?(habitat==='margin'?'wildflowers':habitat==='meadow'?'hayfield':habitat):collection==='crops'?species[active]:['meadow','painterly','lawn'][active])
  for(const [k,v] of Object.entries(tuning.conditions))url.searchParams.set(k,Math.round(100*v))
  if(species[active]==='vineyard')url.searchParams.set('training',training.value)
  if(query.has('gl'))url.searchParams.set('gl','')
  e.currentTarget.href=url.href
}
$('#quality').value=String(quality)
$('#quality').onchange=e=>{quality=+e.target.value;rebuild()}
$('#light').onchange=e=>setLight(e.target.value)
$('#light').value=Object.hasOwn(lighting,query.get('light'))?query.get('light'):'sunset'
setLight($('#light').value)
if(['wind','surface','normals'].includes(query.get('map')))diagnostics(query.get('map'))
rebuild()
frameView(true)
if(query.get('view')==='cob')selectView('cob')
