import * as T from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const springHeight = 1.48
const clearRadius = .84
const outerRadius = 1.006
const frameDepth = .10
const rearFace = -.68
const postWidth = outerRadius - clearRadius
const postCenter = (outerRadius + clearRadius) / 2
const jointOverlap = .08

function grainTexture(){
  const width=128,height=256,data=new Uint8Array(width*height*4)
  let seed=8147
  const random=()=>{
    seed=(seed*1664525+1013904223)>>>0
    return seed/4294967296
  }
  const grooves=Array.from({length:11},()=>({x:random()*width,weight:7+random()*14,phase:random()*Math.PI*2}))
  for(let y=0;y<height;y++){
    const drift=Math.sin(y*.027)*1.25+Math.sin(y*.009+1.6)*1.1
    for(let x=0;x<width;x++){
      let shade=248+(random()-.5)*5+Math.sin(y*.11+x*.018)*1.5
      for(const groove of grooves){
        const distance=Math.abs(x-groove.x-drift-Math.sin(y*.017+groove.phase)*.65)
        if(distance<.72)shade-=groove.weight
        else if(distance<2.1)shade-=groove.weight*.18
      }
      const i=(y*width+x)*4
      const value=Math.max(216,Math.min(255,Math.round(shade)))
      data[i]=value;data[i+1]=value;data[i+2]=value;data[i+3]=255
    }
  }
  const texture=new T.DataTexture(data,width,height,T.RGBAFormat)
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.repeat.set(2.4,2.1)
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  return texture
}

function archBand(){
  const profile=new T.Shape()
  profile.moveTo(-outerRadius,springHeight)
  profile.absarc(0,springHeight,outerRadius,Math.PI,0,true)
  profile.lineTo(clearRadius,springHeight)
  profile.absarc(0,springHeight,clearRadius,0,Math.PI,false)
  profile.closePath()
  return new T.ExtrudeGeometry(profile,{
    depth:frameDepth,
    bevelEnabled:false,
    curveSegments:48,
    steps:1
  })
}

function beam(width,height,depth,x,y,z,angle=0){
  const geometry=new T.BoxGeometry(width,height,depth)
  if(angle)geometry.rotateZ(angle)
  geometry.translate(x,y,z)
  return geometry
}

function woodColor(hex){
  return new T.Color(hex)
}

function addPart(parts,geometry,color){
  geometry.clearGroups()
  if(geometry.index){
    const expanded=geometry.toNonIndexed()
    geometry.dispose()
    geometry=expanded
  }
  const tint=woodColor(color),colors=new Float32Array(geometry.attributes.position.count*3)
  for(let i=0;i<colors.length;i+=3){
    colors[i]=tint.r;colors[i+1]=tint.g;colors[i+2]=tint.b
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  parts.push(geometry)
}

function addFrame(parts,faceZ){
  const arch=archBand()
  arch.translate(0,0,faceZ-frameDepth)
  addPart(parts,arch,0x896746)

  const postZ=faceZ-frameDepth/2
  for(const side of [-1,1]){
    addPart(parts,beam(postWidth,springHeight,frameDepth,side*postCenter,springHeight/2,postZ),0x896746)
    const tenonWidth=.11
    addPart(parts,beam(tenonWidth,jointOverlap,frameDepth*.82,side*postCenter,springHeight+jointOverlap/2,postZ),0x896746)
  }

  // Flush hardwood pegs pin each stile into the curved head.
  const pegRadius=.009
  const pegLength=.008
  for(const side of [-1,1]){
    const peg=new T.CylinderGeometry(pegRadius,pegRadius,pegLength,12,1,false)
    peg.rotateX(Math.PI/2)
    peg.translate(side*postCenter,springHeight+.04,faceZ-pegLength/2)
    addPart(parts,peg,0x9d7a53)
  }
}

function makeParts(){
  const parts=[]
  addFrame(parts,0)
  addFrame(parts,rearFace)

  // A small number of square ties make a shallow planted roof between the heads.
  const tieFront=-frameDepth
  const tieBack=rearFace-frameDepth
  const tieLength=tieFront-tieBack+.024
  const tieCenter=(tieFront+tieBack)/2
  const tieSize=.04
  const tieRadius=postCenter
  for(const degrees of [30,60,90,120,150]){
    const angle=degrees*Math.PI/180
    const x=tieRadius*Math.cos(angle)
    const y=springHeight+tieRadius*Math.sin(angle)
    addPart(parts,beam(tieSize,tieSize,tieLength,x,y,tieCenter),0x896746)
  }

  // Narrow cross rails tie the two stiles together along each side.
  for(const side of [-1,1]){
    for(const y of [.36,.78,1.20]){
      addPart(parts,beam(.038,.038,tieLength,side*postCenter,y,tieCenter),0x896746)
    }
  }
  return parts
}

export function roseArch(group,assets){
  const parts=makeParts()
  const geometry=mergeGeometries(parts,false)
  for(const part of parts)part.dispose()
  if(!geometry)throw new Error('Could not combine rose arch timber geometry')
  const positions=geometry.attributes.position
  for(let i=0;i<positions.count;i++){
    if(Math.abs(positions.getY(i))<1e-6)positions.setY(i,0)
    if(positions.getZ(i)>0&&positions.getZ(i)<1e-6)positions.setZ(i,0)
  }
  positions.needsUpdate=true
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()

  const grain=grainTexture()
  const material=new T.MeshStandardMaterial({
    color:0xffffff,
    map:grain,
    vertexColors:true,
    roughness:.91
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.castShadow=true
  mesh.receiveShadow=true
  group.add(mesh)
  assets.push(geometry,grain,material)
}
