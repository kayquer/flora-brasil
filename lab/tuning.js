import {sin,abs,mix,smoothstep} from 'three/tsl'
import {createGrassWind,grassProfiles,cropProfiles,biomeProfiles,vineyardProfile,vineyardLayout} from 'flora-brasil'

const $=selector=>document.querySelector(selector)
const grass=Object.values(grassProfiles)
function mownStrip(xz,progress){
  const center=sin(xz.y.mul(.91).sub(3.43)).mul(.77)
  const edge=smoothstep(.57,.74,abs(xz.x.sub(center)))
  return mix(progress,1,edge)
}

export function createTuning({query,rebuild,requestRender,play,collection,habitat,cropAt,initialVine}){
  const preset=i=>collection==='crops'?cropProfiles[cropAt(i)]??vineyardProfile:grass[i]
  const panel=$('#panel'), tune=$('#tune'), clumps=$('#clumps')
  const sliders=[...panel.querySelectorAll('input'),$('#wind')]
  let crops=collection==='crops',margin=collection==='margin',customMaturity=query.has('maturity')
  let profile=biomeProfiles[habitat],activeVine=initialVine
  function defaults(vine=false){
    const type=profile===biomeProfiles.tracks?'tracks':profile===biomeProfiles.garden?'garden':
      profile===biomeProfiles.thicket?'thicket':'meadow'
    $('#flowersName').textContent=profile?.mix?(profile===biomeProfiles.aftermath?'Windrows':profile===biomeProfiles.palatinate?'Flower strip':'Companion crops'):type==='garden'?'Bed cover':'Wildflowers'
    $('#disturbanceName').textContent=type==='tracks'?'Wheel wear':'Soil disturbance'
    $('#habitatNote').textContent=(profile?.note??{
      tracks:'Wheel wear opens two ruts. Grass and flowers grow down the middle.',
      garden:'Bed cover sets the density of hollyhocks and violet sage.',
      thicket:'Disturbance opens gaps in the brambles. Damp areas favor nettles.',
      meadow:'Soil moisture shifts the balance from fine grasses to reeds and cattails. Disturbance opens space for flowers.'
    }[type])+' Release to replant.'
    for(const [id,v] of [['moisture',profile?.moisture??.43],['disturbance',profile?.disturbance??.56],
      ['maturity',crops?(vine?.88:.60):margin&&profile?profile.maturity:.50]]){
      const el=$('#'+id)
      el.defaultValue=String(Math.round(v*100))
      if(id!=='maturity'||!customMaturity)el.value=el.defaultValue
    }
  }
  defaults(initialVine)
  const cultivation=$('#cultivation')
  cultivation.value=query.get('cultivation')??''
  cultivation.onchange=()=>{display();rebuild()}
  const layout=$('#layout')
  layout.value=query.get('layout')==='edge'?'edge':'patches'
  layout.onchange=()=>{display();rebuild()}
  const alleys=$('#alleys')
  alleys.value=query.get('alleys')==='grass'?'grass':'alternate'
  alleys.onchange=()=>rebuild()
  const value=id=>Number($('#'+id).value)
  for(const slider of sliders){
    const val=Number(query.get(slider.id))
    if(query.has(slider.id)&&Number.isFinite(val))slider.value=String(val)
  }
  let savedClumps=value('clumping')||100
  if(query.has('even'))$('#clumping').value=0
  let sheltered=query.has('shelter'), playing=false
  let local=collection==='grass'&&query.has('strip'),growth=value('growth')/100
  if(local&&!query.has('growth')){growth=0;$('#growth').value=0}
  let targetX,targetZ,manualWind=false

  function target(){
    const a=value('bearing')*Math.PI/180
    targetX=Math.cos(a)*value('wind')
    targetZ=Math.sin(a)*value('wind')
  }
  target()
  const wind=createGrassWind(targetX,targetZ)
  function display(){
    const enabled=value('clumping')>0
    $('#cobSlider').value=value('maturity')
    $('#maturityReadout').textContent=value('maturity')+'%'
    clumps.ariaPressed=String(enabled)
    clumps.textContent=enabled?'Clumps on':'Clumps off'
    $('#shelter').ariaPressed=String(sheltered)
    $('#shelter').textContent=sheltered?'✓ West side sheltered':'Shelter west side'
    $('#playGrowth').textContent=playing?'Stop':crops?'Grow crop':margin?'Grow stand':'Regrow'
    $('[data-tab=scatter]').textContent=margin?'Habitat':crops?'Rows':'Scatter'
    $('#widthName').textContent=margin&&profile&&layout.value==='patches'?'Group size':'Strip width'
    $('#bandVal').textContent=value('band').toFixed(2)+' m'
    $('#densityName').textContent=margin&&!profile?'Flower density':'Density'
    $('#mow').ariaPressed=String(!local&&growth<1)
    $('#strip').ariaPressed=String(local&&growth<1)
    for(const id of ['growth','height','variation','density','clumping','gusts','row','wear','jitter','maturity','drought','wetness','moisture','disturbance','flowers']){
      $('#'+id+'Val').textContent=value(id)+'%'
    }
    if(activeVine){
      const training=$('#training').value
      const layout=vineyardLayout({training,density:value('density')/100})
      const {spacing,vinesPerBay:n,span,postHeight,rowSpacing}=layout
      const h=value('height')/100
      $('#rowVal').textContent=(rowSpacing*value('row')/100).toFixed(2)+' m'
      $('#vineBay').textContent=spacing.toFixed(2)+' m between vines · '+n+(n===1?' vine':' vines')+
        ' per '+span.toFixed(2)+' m bay. '+(training==='y'?
        (vineyardProfile.doubleArch.postLength*h).toFixed(2)+' m posts, '+
        (postHeight*h).toFixed(2)+' m above ground.':'')
    }
    $('#windArrow').style.transform='rotate('+value('bearing')+'deg)'
    $('#bearingVal').textContent=value('bearing')+'°'
    $('#cutVal').textContent=value('cut').toFixed(1)+' cm'
    $('#patchVal').textContent=value('patch').toFixed(2)+' m'
    $('#clumpVal').textContent=value('clump')+' cm'
    $('#patch').disabled=$('#clump').disabled=!enabled
  }
  function showPanel(open){
    panel.hidden=!open
    tune.setAttribute('aria-expanded',String(open))
    if(!open)tune.focus({preventScroll:true})
  }
  $('#habitat').onclick=()=>{$('[data-tab=scatter]').click();showPanel(true)}
  tune.onclick=()=>showPanel(panel.hidden)
  $('#close').onclick=()=>showPanel(false)
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)showPanel(false)})
  for(const tab of panel.querySelectorAll('[data-tab]'))tab.onclick=()=>{
    for(const b of panel.querySelectorAll('[data-tab]'))b.ariaPressed=String(b===tab)
    for(const p of panel.querySelectorAll('[data-pane]'))p.hidden=p.dataset.pane!==tab.dataset.tab
  }
  function setStage(next,active){
    growth=next
    playing=active
    $('#growth').value=String(Math.round(growth*100))
    display()
    requestRender()
  }
  $('#growth').oninput=()=>setStage(value('growth')/100,false)
  $('#mow').onclick=()=>{local=false;setStage(0,false)}
  $('#strip').onclick=()=>{local=true;setStage(0,false)}
  $('#playGrowth').onclick=()=>{
    if(playing){setStage(growth,false);return}
    setStage(growth>=1?0:growth,true)
    play()
  }
  $('#cobSlider').oninput=e=>{
    $('#maturity').value=e.target.value
    $('#maturity').dispatchEvent(new Event('input'))
  }
  for(const id of ['wind','bearing','gusts','cut','height','wetness','drought','maturity']){
    $('#'+id).oninput=()=>{
      if(id==='maturity')customMaturity=true
      if(id==='wind'||id==='bearing'){manualWind=true;target()}
      display()
      requestRender()
    }
  }
  for(const slider of panel.querySelectorAll('[data-pane="scatter"] input')){
    slider.oninput=display
    slider.onchange=()=>{
      if(value('clumping'))savedClumps=value('clumping')
      display()
      rebuild()
    }
  }
  $('#shelter').onclick=()=>{sheltered=!sheltered;display();rebuild()}
  clumps.onclick=()=>{
    $('#clumping').value=value('clumping')?0:savedClumps
    display()
    rebuild()
  }
  $('#resetTune').onclick=()=>{
    for(const slider of sliders)slider.value=slider.defaultValue
    local=sheltered=playing=customMaturity=false
    cultivation.value=''
    layout.value='patches'
    alleys.value='alternate'
    savedClumps=100
    $('#map').value=''
    $('#map').dispatchEvent(new Event('change'))
    growth=1
    target()
    Object.assign(wind,{x:targetX,z:targetZ,offsetX:0,offsetZ:0})
    display()
    rebuild()
  }
  display()
  const tab=[...panel.querySelectorAll('[data-tab]')].find(button=>button.dataset.tab===query.get('tune'))
  if(tab){tab.click();showPanel(true)}

  return {
    wind,
    selectPlot(which,vine=false){
      activeVine=vine
      profile=biomeProfiles[which]
      defaults(vine)
      display()
    },
    switchTo(next){
      activeVine=false
      collection=next
      crops=next==='crops'
      margin=next==='margin'
      defaults()
      local=playing=false
      growth=1
      $('#growth').value='100'
      display()
    },
    placement(style){
      const p=preset(style)
      const spacing=margin?{
        width:value('band'),moisture:value('moisture')/100,flowers:value('flowers')/100,
        disturbance:value('disturbance')/100,variation:value('variation')/100
      }:crops?{
        rowSpacing:p.rowSpacing*value('row')*.01,
        cultivation:p!==vineyardProfile&&cultivation.value||undefined,
        jitter:value('jitter')/100,
        ...(p===vineyardProfile?{wear:value('wear')/100,alleys:alleys.value}:{}),
        heightVariation:.16*value('variation')/100
      }:{
        clumping:Math.min(1,p.clumping*value('clumping')/100),
        patchSize:value('patch'),
        clumpSize:value('clump')/100,
        heightVariation:p.heightVariation*value('variation')/100
      }
      return {
        ...spacing,
        density:value('density')/100,
        windExposureAt:sheltered?x=>{
          const k=Math.max(0,Math.min(1,(x+.6)/1.2))
          return k*k*(3-2*k)
        }:undefined
      }
    },
    update(dt,paused){
      if(paused&&manualWind){
        wind.x=targetX
        wind.z=targetZ
      }
      manualWind=false
      if(!paused){
        wind.advance(dt,targetX,targetZ)
        if(playing){
          growth=Math.min(1,growth+dt/8)
          const next=Math.round(growth*100)
          if(next!==value('growth')||growth===1){
            $('#growth').value=next
            $('#growthVal').textContent=next+'%'
            if(growth===1){playing=false;display()}
          }
        }
      }
      wind.gusts=value('gusts')/100
      const steering=Math.abs(targetX-wind.x)+Math.abs(targetZ-wind.z)>.0001
      const visible=growth>0||collection==='grass'&&(local||value('cut')>0)||margin&&!profile
      return !paused&&(playing||visible&&(steering||wind.gusts>0&&(wind.x!==0||wind.z!==0)))
    },
    get heightScale(){return value('height')*.01},
    get growth(){return growth},
    get conditions(){
      return {wetness:value('wetness')*.01,drought:value('drought')*.01,maturity:value('maturity')*.01}
    },
    apply(field,style){
      if(collection==='grass')field.setGrowthNode(local?mownStrip:null)
      field.setGrowth(growth,collection==='grass'?value('cut')*.01:0)
      field.setHeight((margin?(profile?.height??1):preset(style).height)*this.heightScale)
      field.setConditions(this.conditions)
    }
  }
}
