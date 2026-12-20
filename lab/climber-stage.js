import * as T from 'three/webgpu'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {random} from 'flora-brasil'

export const habits={
  ivy:'Clings with short aerial roots. Keeps its leaves in winter.',
  bostonIvy:'Three lobes per leaf. Branched tendrils end in sticky pads.',
  virginiaCreeper:'Five leaflets fan out from each stalk. Sticky pads grip the surface.',
  honeysuckle:'Twining stems carry pale trumpets and red autumn berries.',
  clematis:'Leaf stalks curl around supports. White flowers turn to silky seed heads.',
  houseVine:'A trained grapevine with curling tendrils and hanging bunches.'
}
const height=1.68,depth=.46,radius=.086
const opening=(x,y)=>Math.min(Math.hypot(x,y-1.312)-.538,2.697-y)
const headroom=(x,y)=>2.695-y
export function guide(site){
  if(site==='window')return {path:[[-.245,0],[.129,2.563]],clearanceAt:opening}
  if(site==='wall')return {support:{type:'wall',height,depth},
    path:[[-1.124,-.792],[-.901,.096],[-.542,.729],[.03,1.016],[.269,1.559],[.721,1.984],[.867,2.549],[.721,3.376]]}
  if(site==='corner')return {support:{type:'corner'},clearanceAt:headroom}
  return {support:{type:'pole',radius},clearanceAt:headroom}
}
export function cameraView(site,view,aspect){
  const w=site==='wall',pole=site==='pole',corner=site==='corner'
  const center=corner?[-.286,1.326,-.308]:w?[-.08,.814,-.089]:[0,1.335,0]
  const angle=corner?.779:w?.289:.174
  const distance=site==='window'?4.957:pole?4.813:w?4.196:4.996
  const portrait=Math.max(1,(w?1.194:corner?.959:pole?.471:.849)/aspect)
  let focus=center,azimuth=angle,altitude=w?.297:.139,range=distance*portrait
  if(view==='back'){
    if(w||pole)azimuth+=Math.PI
    else azimuth=corner?1.543:-.897
    altitude=w?.413:.301
  }
  if(view==='top'){azimuth=corner?.78:.012;altitude=1.477;range=(w?2.926:corner?3.66:pole?1.842:3.74)*portrait}
  if(view==='detail'){
    focus=w?[.387,1.582,-.126]:corner?[.012,1.502,0]:pole?[0,1.57,0]:[-.522,1.394,0]
    azimuth=corner?.797:w?.489:-.244
    altitude=w?.402:.116
    range=(w?1.372:pole?.898:1.182)*Math.max(1,.667/aspect)
  }
  return {focus,azimuth,altitude,range}
}

function grain(wood,stone){
  const c=document.createElement('canvas'),ctx=c.getContext('2d')
  const s=c.width=c.height=768,rng=random(7419)
  ctx.fillStyle=wood?'#bc9771':stone?'#b9aa91':'#dfd5ba';ctx.fillRect(0,0,s,s)
  for(const [grid,alpha] of [[5,.162],[16,.155],[47,.12],[126,.127]]){
    const sample=document.createElement('canvas'),k=sample.getContext('2d')
    sample.width=grid;sample.height=wood?Math.ceil(grid*.083):grid
    for(let i=0;i<grid;i++)for(let j=0;j<sample.height;j++){
      const n=86+rng()*169|0
      k.fillStyle='rgb('+[n,n*.973,n*.916].join(',')+')'
      k.fillRect(i,j,1,1)
    }
    ctx.globalAlpha=alpha;ctx.drawImage(sample,0,0,s,s)
  }
  ctx.globalAlpha=1
  if(stone){
    for(let y=0;y<s;y+=96){
      let x=-Math.ceil(rng()*124)
      while(x<s){
        const w=Math.ceil(146+165*rng())
        const n=Math.floor(212+29*rng())
        ctx.fillStyle='rgba('+[n,n-10,n-28,.536].join(',')+')'
        ctx.beginPath();ctx.roundRect(x+1.6,y+1.7,w-3.2,92.6,[5,3,7,3]);ctx.fill()
        ctx.fillStyle='#fffae45e';ctx.fillRect(x+6,y+2,w-11,1.91)
        ctx.fillStyle='#4b423621';ctx.fillRect(x+7,y+93,w-12,1.6)
        x+=w
      }
    }
  }
  const image=ctx.getImageData(0,0,s,s),data=image.data
  for(let i=0;i<data.length;i+=4){
    const g=(rng()-.5)*18-(rng()<.004?39:0)
    for(let j=0;j<3;j++)data[i+j]+=g
  }
  ctx.putImageData(image,0,0)
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  return map
}

export function landscape(scene){
  const forest=grain(false,false),timber=grain(true,false),stone=grain(false,true)
  const mat=(map,color)=>new T.MeshStandardMaterial({map,color,roughness:.92})
  const limestone=mat(stone,0xeee9dd),ledge=mat(forest,0xf7edda),oak=mat(timber,0xd39860)
  const base=new T.PlaneGeometry(99,99).rotateX(-Math.PI/2)
  forest.repeat.set(6,6)
  const floor=new T.Mesh(base,mat(forest,0xada688))
  floor.receiveShadow=true;scene.add(floor)
  const group=new T.Group()
  scene.add(group)
  function add(g,m){
    const o=new T.Mesh(g,m)
    o.castShadow=o.receiveShadow=true;group.add(o)
    return o
  }
  function block(x,y,z,w,h,d){
    const g=new T.BoxGeometry(w,h,d).translate(x,y,z)
    const {position:p,normal:n,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const a=Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i)
      const b=Math.abs(n.getY(i))>.5?p.getZ(i):p.getY(i)
      uv.setXY(i,a/1.94,b/1.94)
    }
    return g
  }
  return function set(site){
    for(const o of group.children)o.geometry.dispose()
    group.clear()
    if(site==='wall'){
      const w=4.62,cap=.112
      add(block(0,(height-cap)/2,-depth/2,w,height-cap,depth),limestone)
      const span=w/8
      const top=Array.from({length:8},(_,i)=>new RoundedBoxGeometry(span-.003,cap,depth,1,.007)
        .translate(-w/2+span*(i+.5),height-cap/2,-depth/2))
      add(mergeGeometries(top),ledge)
      top.forEach(g=>g.dispose())
    }else if(site==='corner'){
      const w=1.937,h=2.718,t=.286
      const walls=[block(-w/2,h/2,-t/2,w,h,t),block(-t/2,h/2,-(w+t)/2,t,h,w-t)]
      add(mergeGeometries(walls),limestone)
      walls.forEach(g=>g.dispose())
    }else if(site==='pole'){
      const g=new T.CylinderGeometry(radius,radius,2.718,64)
      const post=add(g,oak)
      post.position.y=1.359
    }else{
      const outer=new T.Shape()
      outer.moveTo(-1.842,0);outer.lineTo(1.842,0);outer.lineTo(1.842,2.719);outer.lineTo(-1.842,2.719);outer.closePath()
      const hole=new T.Path()
      hole.absarc(0,1.312,.493,0,Math.PI*2,true)
      outer.holes.push(hole)
      const g=new T.ExtrudeGeometry(outer,{depth:.283,curveSegments:56,bevelEnabled:false})
      const uv=g.attributes.uv
      for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)/1.94,uv.getY(j)/1.94)
      add(g,limestone).position.z=-.283
      const circle=new T.Shape()
      circle.absarc(0,0,.531,0,Math.PI*2,false)
      const eye=new T.Path();eye.absarc(0,0,.493,0,Math.PI*2,true);circle.holes.push(eye)
      add(new T.ExtrudeGeometry(circle,{depth:.025,bevelSegments:2,bevelSize:.003,bevelThickness:.004,curveSegments:56}),ledge)
        .position.set(0,1.312,-.003)
    }
  }
}
